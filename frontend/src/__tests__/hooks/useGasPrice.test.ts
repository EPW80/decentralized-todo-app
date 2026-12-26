import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGasPrice, useHistoricalGasPrice } from '../../hooks/useGasPrice';
import * as Web3Context from '../../contexts/Web3Context';

// Mock the Web3Context
vi.mock('../../contexts/Web3Context', () => ({
  useWeb3: vi.fn(),
}));

// Mock fetch
global.fetch = vi.fn();

describe('useGasPrice Hook', () => {
  const mockProvider = {
    getFeeData: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    vi.mocked(Web3Context.useWeb3).mockReturnValue({
      provider: mockProvider as any,
      chainId: 1,
      address: '0x123',
      isConnected: true,
      isConnecting: false,
      error: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      switchNetwork: vi.fn(),
    });

    mockProvider.getFeeData.mockResolvedValue({
      gasPrice: BigInt(30000000000), // 30 Gwei
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns initial loading state', async () => {
    const { result } = renderHook(() => useGasPrice());

    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  });

  it('fetches gas price from provider', async () => {
    const { result } = renderHook(() => useGasPrice());

    // Advance timers to allow async operations
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.current).toBeGreaterThan(0);
    expect(result.current.fast).toBeGreaterThan(result.current.standard);
    expect(result.current.standard).toBeGreaterThan(result.current.slow);
  });

  it('attempts API fetch for supported networks when VITE_ETHERSCAN_API_KEY is configured', async () => {
    vi.stubEnv('VITE_ETHERSCAN_API_KEY', 'test-api-key');
    const mockApiResponse = {
      status: '1',
      result: {
        SafeGasPrice: '25',
        ProposeGasPrice: '30',
        FastGasPrice: '35',
      },
    };

    (global.fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockApiResponse,
    });

    const { result } = renderHook(() => useGasPrice());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.slow).toBe(25);
    expect(result.current.standard).toBe(30);
    expect(result.current.fast).toBe(35);
    vi.unstubAllEnvs();
  });

  it('uses provider fee data when no Etherscan API key is configured', async () => {
    const { result } = renderHook(() => useGasPrice());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(global.fetch).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
    expect(result.current.current).toBe(30);
  });

  it('falls back to provider when API fails', async () => {
    (global.fetch as any).mockRejectedValue(new Error('API Error'));

    const { result } = renderHook(() => useGasPrice());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(result.current.loading).toBe(false);
    // Should still have gas data from provider fallback
    expect(result.current.current).toBeGreaterThan(0);
  });

  it('handles no provider gracefully', async () => {
    vi.mocked(Web3Context.useWeb3).mockReturnValue({
      provider: null,
      chainId: null,
      address: null,
      isConnected: false,
      isConnecting: false,
      error: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      switchNetwork: vi.fn(),
    });

    const { result } = renderHook(() => useGasPrice());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(result.current.loading).toBe(false);

    expect(result.current.error).toBe('No provider connected');
  });

  it('refreshes gas price at specified interval', async () => {
    const { result } = renderHook(() => useGasPrice(5000)); // 5 second interval

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(result.current.loading).toBe(false);
    const initialTimestamp = result.current.lastUpdated;

    // Fast-forward 5 seconds
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(result.current.lastUpdated).toBeGreaterThan(initialTimestamp);
  });

  it('cleans up interval on unmount', () => {
    const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
    const { unmount } = renderHook(() => useGasPrice(5000));

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});

describe('useHistoricalGasPrice Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    vi.mocked(Web3Context.useWeb3).mockReturnValue({
      chainId: 1,
      address: null,
      isConnected: false,
      isConnecting: false,
      error: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      switchNetwork: vi.fn(),
      provider: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns no data without a provider', () => {
    const { result } = renderHook(() => useHistoricalGasPrice());
    expect(result.current).toEqual({loading: false, history: []});
  });

  it('uses actual block numbers and excludes the next block prediction', async () => {
    const send = vi.fn().mockResolvedValue({
      oldestBlock: '0x64', baseFeePerGas: ['0x1', '0x3b9aca00', '0x8'],
    });
    vi.mocked(Web3Context.useWeb3).mockReturnValue({...Web3Context.useWeb3(), provider: { send } as any});
    const { result } = renderHook(() => useHistoricalGasPrice(2));
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(send).toHaveBeenCalledWith('eth_feeHistory', ['0x2', 'latest', []]);
    expect(result.current.history).toEqual([
      { blockNumber: 100, price: 1e-9 }, { blockNumber: 101, price: 1 },
    ]);
  });

  it('does not fabricate data when the RPC rejects fee history', async () => {
    const send = vi.fn().mockRejectedValue(new Error('unsupported'));
    vi.mocked(Web3Context.useWeb3).mockReturnValue({...Web3Context.useWeb3(), provider: { send } as any});
    const { result } = renderHook(() => useHistoricalGasPrice());
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(result.current).toEqual({loading: false, history: []});
  });

  it('clears history on disconnect', async () => {
    const send = vi.fn().mockResolvedValue({oldestBlock: '0x1', baseFeePerGas: ['0x0', '0x1']});
    const disconnected = Web3Context.useWeb3();
    vi.mocked(Web3Context.useWeb3).mockReturnValue({...disconnected, provider: { send } as any});
    const { result, rerender } = renderHook(() => useHistoricalGasPrice());
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(result.current.history).toHaveLength(1);
    vi.mocked(Web3Context.useWeb3).mockReturnValue(disconnected);
    rerender();
    expect(result.current.history).toEqual([]);
  });
});
