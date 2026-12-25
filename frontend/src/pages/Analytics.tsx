import React, { useState, useEffect, useMemo } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { useGasPrice } from '../hooks/useGasPrice';
import { apiService } from '../services/api';
import type { Todo } from '../types/todo';
import GasPriceIndicator from '../components/transaction/GasPriceIndicator';
import GasTrendChart from '../components/charts/GasTrendChart';
import ActivityChart from '../components/charts/ActivityChart';
import NetworkActivityStats from '../components/charts/NetworkActivityStats';
import ConfirmationProgress from '../components/transaction/ConfirmationProgress';
import TransactionTimeline from '../components/transaction/TransactionTimeline';
import type { TransactionStage } from '../types/transaction';

function getRequiredConfirmations(chainId: number | null): number {
  switch (chainId) {
    case 137:
    case 80002:
      return 128;
    case 42161:
    case 421614:
    case 10:
    case 11155420:
    case 31337:
      return 1;
    default:
      return 12;
  }
}

const Analytics: React.FC = () => {
  const { address, chainId, isConnected } = useWeb3();
  const gasData = useGasPrice();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [error, setError] = useState(false);
  const [receipt, setReceipt] = useState<{
    blockNumber: number; confirmations: number; failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isConnected || !address || !chainId) return;
    let active = true;
    apiService.getTodosByAddress(address, true, true, { chainId })
      .then((res) => {
        if (!active) return;
        if (res.success && res.data) setTodos(res.data);
        else setError(true);
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [isConnected, address, chainId]);

  const latestTodo = todos[0];
  const hash = latestTodo?.transactionHash;
  useEffect(() => {
    if (!provider || !hash) return;
    let active = true;
    const loadReceipt = async () => {
      try {
        const tx = await provider.getTransactionReceipt(hash);
        const confirmations = await tx?.confirmations();
        if (active) setReceipt(tx && confirmations !== undefined ? {
          blockNumber: tx.blockNumber, confirmations, failed: tx.status === 0,
        } : null);
      } catch {
        if (active) setReceipt(null);
      }
    };
    void loadReceipt();
    const interval = setInterval(loadReceipt, 15000);
    return () => { active = false; clearInterval(interval); };
  }, [provider, hash]);

  const activityData = useMemo(() => {
    const counts = new Map<string, { created: number; completed: number; deleted: number }>();
    const bump = (iso: string | null | undefined, key: 'created' | 'completed' | 'deleted') => {
      if (!iso) return;
      const day = iso.split('T')[0];
      const existing = counts.get(day) || { created: 0, completed: 0, deleted: 0 };
      existing[key] += 1;
      counts.set(day, existing);
    };

    for (const todo of todos) {
      bump(todo.blockchainCreatedAt, 'created');
      if (todo.completed && todo.blockchainCompletedAt) {
        bump(todo.blockchainCompletedAt, 'completed');
      }
      if (todo.deleted && todo.deletedAt) {
        bump(todo.deletedAt, 'deleted');
      }
    }

    const points: Array<{ date: string; count: number; type: 'created' | 'completed' | 'deleted' }> = [];
    for (const [date, c] of Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b))) {
      if (c.created > 0) points.push({ date, count: c.created, type: 'created' });
      if (c.completed > 0) points.push({ date, count: c.completed, type: 'completed' });
      if (c.deleted > 0) points.push({ date, count: c.deleted, type: 'deleted' });
    }
    return points;
  }, [todos]);

  const requiredConfirmations = getRequiredConfirmations(chainId);
  const stage: TransactionStage = receipt?.failed ? 'failed'
    : receipt && receipt.confirmations >= requiredConfirmations ? 'confirmed' : 'confirming';

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
          Analytics Dashboard
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Network fees and task activity on the connected chain
        </p>
      </div>

      {!isConnected && (
        <div className="glass-layer-2 rounded-2xl p-8 text-center mb-8">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Connect Your Wallet
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Connect your wallet to view real-time analytics and network data
          </p>
        </div>
      )}

      {/* Gas Price Section */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Gas Prices</h2>
        <div className="mb-4">
          {gasData.loading ? 'Loading fees…' : gasData.error ? 'Gas price unavailable' :
            <GasPriceIndicator gasPriceGwei={gasData.current} />}
        </div>
        <GasTrendChart blocks={24} />
      </div>

      {/* Network & Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Network Stats */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Network Activity
          </h2>
          <NetworkActivityStats />
        </div>

        {/* Activity Chart */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Todo Activity
          </h2>
          {error ? <p>Task activity unavailable</p> : <ActivityChart data={activityData} days={7} />}
        </div>
      </div>

      {isConnected && !error && (
        <section className="glass-layer-2 rounded-2xl p-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Latest task creation
          </h2>
          {latestTodo && receipt ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ConfirmationProgress stage={stage} confirmations={receipt.confirmations}
                requiredConfirmations={requiredConfirmations} blockNumber={receipt.blockNumber} />
              <TransactionTimeline currentStage={stage} events={[{
                stage, txHash: hash, blockNumber: receipt.blockNumber,
                timestamp: new Date(latestTodo.blockchainCreatedAt).getTime(),
                message: `Task #${latestTodo.blockchainId} creation`,
              }]} />
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Tracking Section */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          Transaction Tracking
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Confirmation Progress */}
          <div className="glass-layer-2 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
              Confirmation Progress
            </h3>
            <ConfirmationProgress
              stage={demoTransaction.stage}
              confirmations={demoTransaction.confirmations}
              requiredConfirmations={demoTransaction.requiredConfirmations}
              blockNumber={demoTransaction.blockNumber}
              showDetails={true}
            />
          </div>

          {/* Transaction Timeline */}
          <div className="glass-layer-2 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
              Transaction Timeline
            </h3>
            <TransactionTimeline
              chainId={chainId}
              events={[
                {
                  stage: 'initiated',
                  timestamp: Date.now() - 300000,
                  message: 'Transaction initiated',
                },
                {
                  stage: 'pending',
                  timestamp: Date.now() - 240000,
                  message: 'Submitted to mempool',
                  txHash: '0x1234...5678',
                },
                {
                  stage: 'confirming',
                  timestamp: Date.now() - 180000,
                  message: 'Mining confirmation 8/12',
                  blockNumber: 12345678,
                },
              ]}
              currentStage={demoTransaction.stage}
            />
          </div>
        </div>
      </div>

      {/* Info Footer */}
      <div className="glass-layer-1 rounded-2xl p-6 border-2 border-gray-200 dark:border-gray-700">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-lg">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
              About Phase 4 Features
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              This dashboard showcases Phase 4 data visualization features including real-time gas price monitoring,
              historical trends, network activity metrics, security trust scores, and comprehensive transaction tracking.
              All components are network-aware and update automatically based on your connected wallet and blockchain.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
