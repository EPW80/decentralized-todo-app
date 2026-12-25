const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const otherOwner = '0x9999999999999999999999999999999999999999';
const mockTodo = {
  _id: '507f1f77bcf86cd799439011',
  chainId: 31337,
  blockchainId: '1',
  owner: otherOwner,
  deleted: true,
};

jest.mock('../../../src/models/Todo', () => ({
  findById: jest.fn(),
  findByBlockchainId: jest.fn(),
}));

jest.mock('../../../src/services/blockchainService', () => ({
  getContract: jest.fn(),
}));

jest.mock('../../../src/utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
  stream: { write: jest.fn() },
  child: jest.fn(() => ({ error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() })),
}));

const Todo = require('../../../src/models/Todo');
const blockchainService = require('../../../src/services/blockchainService');
const todoRoutes = require('../../../src/routes/todoRoutes');

describe('Todo Routes Ownership Enforcement (Real Controller)', () => {
  let app;
  let token;
  const userAddress = '0x1234567890123456789012345678901234567890';

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api/todos', todoRoutes);
    token = jwt.sign({ address: userAddress }, process.env.JWT_SECRET, { expiresIn: '1d' });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Todo.findById.mockResolvedValue(mockTodo);
    Todo.findByBlockchainId.mockResolvedValue(null);
    blockchainService.getContract.mockReturnValue({
      getTask: jest.fn().mockResolvedValue({ owner: otherOwner, description: 'Other' }),
    });
  });

  it('returns 403 when reading, verifying, restoring, or syncing another user todo', async () => {
    await request(app)
      .get('/api/todos/todo/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    await request(app)
      .get('/api/todos/verify/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    await request(app)
      .post('/api/todos/restore')
      .set('Authorization', `Bearer ${token}`)
      .send({ id: '507f1f77bcf86cd799439011' })
      .expect(403);

    await request(app)
      .post('/api/todos/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ chainId: 31337, blockchainId: '1' })
      .expect(403);
  });

  it('does not overwrite a cached task belonging to another user', async () => {
    Todo.findByBlockchainId.mockResolvedValue(mockTodo);
    blockchainService.getContract.mockReturnValue({getTask: async () => ({owner: userAddress})});
    await request(app).post('/api/todos/sync').set('Authorization', `Bearer ${token}`)
      .send({chainId: 31337, blockchainId: '1'}).expect(403);
  });

  it('checks the owner on every page and supports more than 200 tasks', async () => {
    const tasks = Array.from({length: 201}, (_, i) => ({
      id: BigInt(i + 1), owner: i === 200 ? otherOwner : userAddress,
      description: 'test', createdAt: 123n, completed: false, deleted: false,
    }));
    const page = jest.fn(async (_, __, offset, limit) => tasks.slice(offset, offset + limit));
    blockchainService.getContract.mockReturnValue({getUserTaskDetailsPaginated: page});
    Todo.findByBlockchainId.mockImplementation(async (_, blockchainId) =>
      ({ owner: userAddress, blockchainId, save: jest.fn() }));
    const result = await request(app).post('/api/todos/sync-batch')
      .set('Authorization', `Bearer ${token}`).send({chainId: 31337}).expect(200);
    expect(page).toHaveBeenCalledTimes(3);
    expect(result.body.skipped).toBe(1);
    expect(result.body.data).toHaveLength(200);
    expect(Todo.findByBlockchainId).toHaveBeenCalledTimes(200);
  });

  it('refuses a cache-only restore while the chain still marks a task deleted', async () => {
    Todo.findById.mockResolvedValue({...mockTodo, owner: userAddress});
    blockchainService.getContract.mockReturnValue({getTask: async () => ({owner: userAddress, deleted: true})});
    await request(app).post('/api/todos/restore').set('Authorization', `Bearer ${token}`)
      .send({id: mockTodo._id}).expect(409);
  });

  it('rejects out-of-band PUT /api/todos/:id', async () => {
    const res = await request(app)
      .put('/api/todos/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Tampered' });

    expect(res.status).toBe(404);
  });
});
