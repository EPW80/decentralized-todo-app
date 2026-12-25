import { useState, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';

interface GasPriceData {
  fast: number;
  standard: number;
  slow: number;
  current: number;
  lastUpdated: number;
  loading: boolean;
  error: string | null;
}

// Etherscan API endpoints for different networks (only queried when VITE_ETHERSCAN_API_KEY is configured)
const API_ENDPOINTS: Record<number, string> = {
  1: 'https://api.etherscan.io/api',
  11155111: 'https://api-sepolia.etherscan.io/api',
  137: 'https://api.polygonscan.com/api',
  80002: 'https://api-amoy.polygonscan.com/api',
};

export const useGasPrice = (refreshInterval: number = 15000) => {
  const { provider, chainId } = useWeb3();
  const [gasData, setGasData] = useState<GasPriceData>({
    fast: 0,
    standard: 0,
    slow: 0,
    current: 0,
    lastUpdated: 0,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let intervalId: NodeJS.Timeout;
    let mounted = true;

    const fetchGasPrice = async () => {
      if (!provider || !chainId) {
        setGasData(prev => ({ ...prev, loading: false, error: 'No provider connected' }));
        return;
      }

      try {
        setGasData(prev => ({ ...prev, loading: true, error: null }));

        const apiEndpoint = API_ENDPOINTS[chainId];
        const apiKey = import.meta.env.VITE_ETHERSCAN_API_KEY;

        if (apiEndpoint && apiKey) {
          try {
            const response = await fetch(
              `${apiEndpoint}?module=gastracker&action=gasoracle&apikey=${encodeURIComponent(apiKey)}`
            );
            const data = await response.json();

            if (data.status === '1' && data.result) {
              const { SafeGasPrice, ProposeGasPrice, FastGasPrice } = data.result;

              if (mounted) {
                setGasData({
                  slow: parseFloat(SafeGasPrice || '0'),
                  standard: parseFloat(ProposeGasPrice || '0'),
                  fast: parseFloat(FastGasPrice || '0'),
                  current: parseFloat(ProposeGasPrice || '0'),
                  lastUpdated: Date.now(),
                  loading: false,
                  error: null,
                });
              }
              return;
            }
          } catch (apiError) {
            console.warn('API fetch failed, falling back to provider:', apiError);
          }
        }

        // Use EIP-1559 fee data directly from the connected RPC provider
        const feeData = await provider.getFeeData();
        const gasPriceWei = feeData.gasPrice ?? feeData.maxFeePerGas;
        if (gasPriceWei == null) throw new Error('No fee data available');
        const gasPriceGwei = Number(gasPriceWei) / 1e9;

        if (mounted) {
          setGasData({
            slow: gasPriceGwei * 0.8,
            standard: gasPriceGwei,
            fast: gasPriceGwei * 1.2,
            current: gasPriceGwei,
            lastUpdated: Date.now(),
            loading: false,
            error: null,
          });
        }
      } catch (error) {
        console.error('Error fetching gas price:', error);
        if (mounted) {
          setGasData(prev => ({
            ...prev,
            loading: false,
            error: error instanceof Error ? error.message : 'Failed to fetch gas price',
          }));
        }
      }
    };

    // Initial fetch
    fetchGasPrice();

    // Set up interval for periodic updates
    if (refreshInterval > 0) {
      intervalId = setInterval(fetchGasPrice, refreshInterval);
    }

    return () => {
      mounted = false;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [provider, chainId, refreshInterval]);

  return gasData;
};

// eth_feeHistory returns consecutive blocks plus one prediction for the next block.
export const useHistoricalGasPrice = (blocks: number = 24) => {
  const { provider, chainId } = useWeb3();
  const [history, setHistory] = useState<Array<{ blockNumber: number; price: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHistory([]);
    const loadHistory = async () => {
      try {
        if (!provider || !chainId) return;
        const count = Math.min(Math.max(Math.floor(blocks), 1), 1024);
        const result = await provider.send('eth_feeHistory', [
          `0x${count.toString(16)}`, 'latest', [],
        ]);
        const first = Number(result.oldestBlock);
        if (!Number.isSafeInteger(first) || !Array.isArray(result.baseFeePerGas)) return;
        const points = result.baseFeePerGas.slice(0, -1).map((fee: string, index: number) => ({
          blockNumber: first + index,
          price: Number(BigInt(fee)) / 1e9,
        }));
        if (active) setHistory(points);
      } catch {
        // No historical series is available on this network.
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadHistory();
    return () => { active = false; };
  }, [provider, blocks, chainId]);

  return { history, loading };
};
