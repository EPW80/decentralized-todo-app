import React, { useState } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { useGasPrice } from '../hooks/useGasPrice';
import GasPriceIndicator from '../components/transaction/GasPriceIndicator';
import GasTrendChart from '../components/charts/GasTrendChart';
import ActivityChart from '../components/charts/ActivityChart';
import NetworkActivityStats from '../components/charts/NetworkActivityStats';
import TrustScore from '../components/security/TrustScore';
import ValidationBadge from '../components/security/ValidationBadge';
import ConfirmationProgress from '../components/transaction/ConfirmationProgress';
import TransactionTimeline from '../components/transaction/TransactionTimeline';
import Card from '../components/ui/Card';
import PageTitle from '../components/ui/PageTitle';
import type { TransactionStage } from '../types/transaction';

const Analytics: React.FC = () => {
  const { address, chainId, isConnected } = useWeb3();
  const gasData = useGasPrice();

  // Sample data for demo purposes
  const [demoTransaction] = useState(() => ({
    stage: 'confirming' as TransactionStage,
    confirmations: 8,
    requiredConfirmations: 12,
    blockNumber: 12345678,
    events: [
      { stage: 'initiated' as TransactionStage, timestamp: Date.now() - 300000, message: 'Approved in the wallet' },
      { stage: 'pending' as TransactionStage, timestamp: Date.now() - 240000, message: 'Submitted to the network' },
      {
        stage: 'confirming' as TransactionStage,
        timestamp: Date.now() - 180000,
        message: '8 of 12 confirmations',
        blockNumber: 12345678,
      },
    ],
  }));

  // Sample activity data
  const sampleActivityData = [
    { date: '2025-12-01', count: 5, type: 'created' as const },
    { date: '2025-12-01', count: 3, type: 'completed' as const },
    { date: '2025-12-02', count: 8, type: 'created' as const },
    { date: '2025-12-02', count: 6, type: 'completed' as const },
    { date: '2025-12-02', count: 1, type: 'deleted' as const },
    { date: '2025-12-03', count: 4, type: 'created' as const },
    { date: '2025-12-03', count: 4, type: 'completed' as const },
    { date: '2025-12-04', count: 6, type: 'created' as const },
    { date: '2025-12-04', count: 3, type: 'completed' as const },
    { date: '2025-12-05', count: 7, type: 'created' as const },
    { date: '2025-12-05', count: 5, type: 'completed' as const },
  ];

  // The hook reloads every few seconds; keep the last reading on screen meanwhile.
  const hasGasPrice = isConnected && gasData.lastUpdated > 0;

  return (
    <>
      <PageTitle title="Analytics">
        Block and fee readings come from the network your wallet is on. Panels marked "Sample data" are
        illustrations, not your history.
      </PageTitle>

      <div className="sheet flex-1">
        <div className="wrap space-y-14 py-12 lg:py-16">
          <section>
            <h2 className="double-rule mb-7 pt-5 text-3xl">Network</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              {hasGasPrice ? (
                <GasPriceIndicator gasPriceGwei={gasData.current} variant="detailed" />
              ) : (
                <Card title="Gas price now">
                  <p className="text-ink-muted">
                    {!isConnected
                      ? 'Connect your wallet to read the current fee.'
                      : gasData.error
                        ? 'The network did not return a fee. It will be asked again shortly.'
                        : 'Reading the current fee...'}
                  </p>
                </Card>
              )}
              <NetworkActivityStats />
            </div>
          </section>

          <section>
            <h2 className="double-rule mb-7 pt-5 text-3xl">Trends</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <GasTrendChart hours={24} />
              <ActivityChart data={sampleActivityData} days={7} sample />
            </div>
          </section>

          <section>
            <h2 className="double-rule mb-7 pt-5 text-3xl">Security &amp; trust</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <TrustScore
                address={address ?? undefined}
                transactionCount={42}
                confirmations={10}
                requiredConfirmations={12}
                variant="detailed"
                sample
              />
              <ValidationBadge variant="detailed" />
            </div>
          </section>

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
    </>
  );
};

export default Analytics;
