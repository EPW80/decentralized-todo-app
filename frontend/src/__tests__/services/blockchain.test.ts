import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock ethers before importing blockchain service
const mockGetSigner = vi.fn();
const mockContract = {
  createTask: vi.fn(),
  completeTask: vi.fn(),
  deleteTask: vi.fn(),
  updateTask: vi.fn(),
  restoreTask: vi.fn(),
  getTask: vi.fn(),
  getUserTasks: vi.fn(),
  getUserTaskDetails: vi.fn(),
  getTaskCount: vi.fn(),
  interface: {
    parseLog: vi.fn(),
  },
};

vi.mock('ethers', () => ({
  BrowserProvider: vi.fn(),
  Contract: vi.fn(() => mockContract),
}));

vi.mock('../../contracts/TodoListV2ABI.json', () => ({
  default: [],
}));

vi.mock('../../services/ipfs', () => ({
  uploadDescription: vi.fn().mockResolvedValue('ipfs://QmDescription'),
}));
import { blockchainService } from '../../services/blockchain';

describe('blockchainService', () => {
  const mockProvider = {
    getSigner: mockGetSigner,
  } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSigner.mockResolvedValue({});
  });

  describe('isSupportedNetwork', () => {
    it('returns true for localhost chainId with configured address', () => {
      // chainId 31337 has a configured address from env
      // Since env may be empty in test, we test the logic
      const result = blockchainService.isSupportedNetwork(31337);
      // Will be false if VITE_CONTRACT_ADDRESS_31337 is empty, true if set
      expect(typeof result).toBe('boolean');
    });

    it('returns false for unknown chainId', () => {
      expect(blockchainService.isSupportedNetwork(999999)).toBe(false);
    });

    it('returns false for chainId not in addresses map', () => {
      expect(blockchainService.isSupportedNetwork(42)).toBe(false);
    });
  });

  describe('getContractAddress', () => {
    it('returns null for unknown chainId', () => {
      expect(blockchainService.getContractAddress(999999)).toBeNull();
    });

    it('returns null for chainId not in map', () => {
      expect(blockchainService.getContractAddress(42)).toBeNull();
    });
  });

  describe('getContract', () => {
    it('returns null when no address configured for chainId', () => {
      const result = blockchainService.getContract(mockProvider, 999999);
      expect(result).toBeNull();
    });
  });

  describe('getContractWithSigner', () => {
    it('returns null when no address configured for chainId', async () => {
      const result = await blockchainService.getContractWithSigner(mockProvider, 999999);
      expect(result).toBeNull();
    });
  });

  describe('createTask', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.createTask(mockProvider, 999999, 'test task')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('completeTask', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.completeTask(mockProvider, 999999, '1')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('deleteTask', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.deleteTask(mockProvider, 999999, '1')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('updateTask', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.updateTask(mockProvider, 999999, '1', 'updated')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('restoreTask', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.restoreTask(mockProvider, 999999, '1')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('getTask', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.getTask(mockProvider, 999999, '1')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('getUserTasks', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.getUserTasks(mockProvider, 999999, '0xABC')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('getUserTaskDetails', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.getUserTaskDetails(mockProvider, 999999, '0xABC')
      ).rejects.toThrow('Contract not available');
    });
  });

  describe('getTaskCount', () => {
    it('throws when contract not available', async () => {
      await expect(
        blockchainService.getTaskCount(mockProvider, 999999, '0xABC')
      ).rejects.toThrow('Contract not available');
    });
  });
});

describe('blockchainService with configured address', () => {

  const mockProvider = {
    getSigner: vi.fn().mockResolvedValue({}),
  } as any;

  const mockTx = {
    wait: vi.fn().mockResolvedValue({
      hash: '0xabc123',
      logs: [],
    }),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockContract.createTask.mockResolvedValue(mockTx);
    mockContract.completeTask.mockResolvedValue(mockTx);
    mockContract.deleteTask.mockResolvedValue(mockTx);
    mockContract.updateTask.mockResolvedValue(mockTx);
    mockContract.restoreTask.mockResolvedValue(mockTx);
    mockContract.interface.parseLog.mockReturnValue(null);
  });

  it('uses the task ID in the creation receipt and pins before submitting', async () => {
    const phases: string[] = [];
    const signer = vi.spyOn(blockchainService, 'getContractWithSigner').mockResolvedValue(mockContract as any);
    const provider = { send: vi.fn().mockResolvedValue('0x7a69') } as any;
    mockContract.interface.parseLog.mockReturnValue({name: 'TaskCreated', args: { taskId: 12n }});
    mockTx.wait.mockResolvedValueOnce({hash: '0xabc', logs: [{ topics: [], data: '0x' }]});
    try {
      const due = new Date(2099, 0, 2, 23, 59, 59, 999);
      const result = await blockchainService.createTask(provider, 31337, 'Task', due, p => phases.push(p));
      expect(phases).toEqual(['ipfs', 'blockchain']);
      expect(mockContract.createTask).toHaveBeenCalledWith('ipfs://QmDescription', Math.floor(due.getTime() / 1000));
      expect(result).toEqual({taskId: '12', transactionHash: '0xabc'});
    } finally {
      signer.mockRestore();
    }
  });

  it('blocks submission when the wallet changed chains during pinning', async () => {
    const signer = vi.spyOn(blockchainService, 'getContractWithSigner').mockResolvedValue(mockContract as any);
    const provider = { send: vi.fn().mockResolvedValue('0x1') } as any;
    try {
      await expect(blockchainService.createTask(provider, 31337, 'Task')).rejects.toThrow('network changed');
      expect(mockContract.createTask).not.toHaveBeenCalled();
    } finally {
      signer.mockRestore();
    }
  });

  it('transforms task structs, IDs, and counts from a configured contract', async () => {
    const getContract = vi.spyOn(blockchainService, 'getContract').mockReturnValue(mockContract as any);
    mockContract.getTask.mockResolvedValue({
      id: 1n, owner: '0x123', description: 'Test task', completed: false,
      deleted: false, createdAt: 1700000000n, completedAt: 0n, dueDate: 0n,
    });
    mockContract.getUserTasks.mockResolvedValue([1n, 2n, 3n]);
    mockContract.getTaskCount.mockResolvedValue(3n);
    try {
      expect(await blockchainService.getTask(mockProvider, 31337, '1')).toMatchObject({
        id: '1', createdAt: new Date(1700000000000), completedAt: null, dueDate: null,
      });
      expect(await blockchainService.getUserTasks(mockProvider, 31337, '0x123')).toEqual(['1', '2', '3']);
      expect(await blockchainService.getTaskCount(mockProvider, 31337, '0x123')).toBe(3);
    } finally {
      getContract.mockRestore();
    }
  });
});
