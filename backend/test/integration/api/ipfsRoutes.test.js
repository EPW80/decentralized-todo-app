const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../../../src/services/ipfsService', () => ({
  pinDescription: jest.fn(),
}));
jest.mock('../../../src/utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
  stream: { write: jest.fn() },
  child: jest.fn(() => ({ error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() })),
}));

const { pinDescription } = require('../../../src/services/ipfsService');
const ipfsRoutes = require('../../../src/routes/ipfsRoutes');

describe('IPFS Routes Integration Tests', () => {
  let app;
  let token;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api/ipfs', ipfsRoutes);
    token = jwt.sign(
      { address: '0x1234567890123456789012345678901234567890' },
      process.env.JWT_SECRET,
      { expiresIn: '1d' },
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should require JWT authentication for POST /api/ipfs/pin', async () => {
    await request(app)
      .post('/api/ipfs/pin')
      .send({ description: 'Buy milk' })
      .expect(401);
  });

  it('should validate description length and non-empty', async () => {
    await request(app)
      .post('/api/ipfs/pin')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: '   ' })
      .expect(400);

    await request(app)
      .post('/api/ipfs/pin')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'a'.repeat(501) })
      .expect(400);
  });

  it('should pin description and return ipfsUri when authenticated', async () => {
    pinDescription.mockResolvedValue('ipfs://QmTestHash');

    const res = await request(app)
      .post('/api/ipfs/pin')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Buy milk' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.ipfsUri).toBe('ipfs://QmTestHash');
    expect(pinDescription).toHaveBeenCalledWith('Buy milk');
  });
});
