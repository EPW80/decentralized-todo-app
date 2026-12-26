import React, { useState, useEffect, useMemo } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { useGasPrice } from '../hooks/useGasPrice';
import { apiService } from '../services/api';
import type { Todo } from '../types/todo';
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
  const { address, chainId } = useWeb3();
  return <WalletAnalytics key={`${address}-${chainId}`} />;
};

const WalletAnalytics: React.FC = () => {
  const { address, chainId, provider, isConnected } = useWeb3();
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
              <GasTrendChart blocks={24} />
              {error ? <Card title="Task activity"><p>Task activity unavailable</p></Card>
                : !isConnected ? <Card title="Task activity"><p>Connect your wallet to view task activity.</p></Card>
                  : <ActivityChart data={activityData} days={7} />}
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

          <section>
            <h2 className="double-rule mb-7 pt-5 text-3xl">Transaction tracking</h2>
            {isConnected && !error && latestTodo && receipt ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Confirmation progress">
                  <ConfirmationProgress stage={stage} confirmations={receipt.confirmations}
                    requiredConfirmations={requiredConfirmations} blockNumber={receipt.blockNumber} showDetails />
                </Card>
                <Card title="Transaction timeline">
                  <TransactionTimeline chainId={latestTodo.chainId} currentStage={stage} events={[{
                    stage, txHash: hash, blockNumber: receipt.blockNumber,
                    timestamp: new Date(latestTodo.blockchainCreatedAt).getTime(),
                    message: `Task #${latestTodo.blockchainId} creation`,
                  }]} />
                </Card>
              </div>
            ) : <p>{!isConnected ? 'Connect your wallet to view transactions.'
              : error ? 'Task activity unavailable'
                : latestTodo ? 'Transaction receipt unavailable' : 'No task creation to display'}</p>}
          </section>
        </div>
      </div>
    </>
  );
};

export default Analytics;
