import React, { useState, useEffect } from 'react';
import { useWeb3 } from '../../contexts/Web3Context';
import { useGasPrice } from '../../hooks/useGasPrice';
import Card from '../ui/Card';

interface NetworkStats {
  blockNumber: number;
  blockTime: number;
}

const NetworkActivityStats: React.FC = () => {
  const { provider, chainId, isConnected } = useWeb3();
  const gasData = useGasPrice();
  const [stats, setStats] = useState<NetworkStats>({
    blockNumber: 0,
    blockTime: 0,
  });

  useEffect(() => {
    let mounted = true;

    const fetchNetworkStats = async () => {
      if (!provider || !isConnected) return;

      try {
        // Get current block number
        const blockNumber = await provider.getBlockNumber();
        const block = await provider.getBlock(blockNumber);

        // Get previous block to calculate block time
        const prevBlock = await provider.getBlock(blockNumber - 1);
        const blockTime = block && prevBlock
          ? block.timestamp - prevBlock.timestamp
          : 0;

        if (mounted) {
          setStats({ blockNumber, blockTime });
        }
      } catch (error) {
        console.error('Error fetching network stats:', error);
      }
    };

    // Initial fetch
    fetchNetworkStats();

    // Subscribe to new blocks
    const handleBlock = (blockNumber: number) => {
      if (mounted) {
        setStats(prev => ({ ...prev, blockNumber }));
      }
    };
    provider?.on('block', handleBlock);

    return () => {
      mounted = false;
      provider?.off('block', handleBlock);
    };
  }, [provider, isConnected]);

  const getNetworkName = (chainId: number | null): string => {
    const names: Record<number, string> = {
      1: 'Ethereum Mainnet',
      11155111: 'Sepolia Testnet',
      137: 'Polygon',
      80002: 'Amoy Testnet',
      42161: 'Arbitrum One',
      421614: 'Arbitrum Sepolia',
      10: 'Optimism',
      11155420: 'Optimism Sepolia',
      31337: 'Localhost',
    };
    return chainId ? names[chainId] || `Chain ${chainId}` : 'Not Connected';
  };

  const formatTimestamp = (timestamp: number): string => {
    if (!timestamp) return 'never';
    const seconds = Math.floor(Date.now() / 1000 - timestamp);
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  if (!isConnected) {
    return (
      <Card title="Network activity" note="Not connected">
        <p className="text-ink-muted">Blocks and fees are read through your wallet. Connect it to see them.</p>
      </Card>
    );
  }

  const gwei = (value: number) => (gasData.lastUpdated ? value.toFixed(1) : '...');
  const speeds = [
    { name: 'Slow', value: gasData.slow },
    { name: 'Standard', value: gasData.standard },
    { name: 'Fast', value: gasData.fast },
  ];
  const fastest = Math.max(...speeds.map((s) => s.value), 1);

  return (
    <Card title="Network activity" note={getNetworkName(chainId)}>
      <dl className="grid grid-cols-2 gap-6">
        <div>
          <dt className="text-ink-muted">Current block</dt>
          <dd className="numeral mt-2 text-3xl sm:text-4xl">{stats.blockNumber.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Block time</dt>
          <dd className="numeral mt-2 text-3xl sm:text-4xl">{stats.blockTime > 0 ? `${stats.blockTime}s` : 'N/A'}</dd>
        </div>
      </dl>

      <h4 className="mt-8 border-t border-rule pt-5 font-medium">Gas price by speed</h4>
      <ul className="mt-3 space-y-3">
        {speeds.map(({ name, value }) => (
          <li key={name}>
            <p className="flex items-baseline justify-between">
              <span className="text-ink-muted">{name}</span>
              <span className="tabular-nums">{gwei(value)} Gwei</span>
            </p>
            <div className="meter mt-1.5" aria-hidden="true">
              <span style={{ width: `${(value / fastest) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-auto pt-6 text-sm text-ink-subtle">
        Fees updated {formatTimestamp(Math.floor(gasData.lastUpdated / 1000))}
      </p>
    </Card>
  );
};

export default NetworkActivityStats;
