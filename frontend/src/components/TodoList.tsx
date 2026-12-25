import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { apiService } from '../services/api';
import { blockchainService } from '../services/blockchain';
import TodoItem from './TodoItem';
import AddTodoForm from './AddTodoForm';
import LoadingSpinner from './LoadingSpinner';
import Landing from './Landing';
import { AlertIcon, ChevronLeftIcon, ChevronRightIcon, RefreshIcon, SyncIcon } from './ui/Icons';
import type { Todo, UserStats } from '../types/todo';

const EMPTY_STATES = {
  all: {
    title: 'Ready to start',
    text: 'Create your first task and sign it with your wallet. It will appear here once the network confirms it.',
  },
  active: {
    title: 'All caught up',
    text: 'Nothing is waiting on you. Add a new task, or look back over the completed ones.',
  },
  completed: {
    title: 'No completed tasks yet',
    text: 'Tick a task off and it moves here, dated by the block that recorded it.',
  },
};

const TodoList: React.FC = () => {
  const { address, isConnected, provider, chainId } = useWeb3();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const fetchTodos = useCallback(async () => {
    if (!address) return;

    setLoading(true);
    setError(null);

    try {
      const response = await apiService.getTodosByAddress(address, true, false);
      if (response.success && response.data) {
        setTodos(response.data);
      } else {
        console.error('Todos fetch failed:', response);
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        console.error('Error fetching todos:', err);
        setError(err.message || 'Failed to fetch todos');
      } else {
        console.error('Error fetching todos:', err);
        setError('Failed to fetch todos');
      }
    } finally {
      setLoading(false);
    }
  }, [address]);

  const fetchStats = useCallback(async () => {
    if (!address) return;

    try {
      const response = await apiService.getUserStats(address);
      if (response.success && response.data) {
        setStats(response.data);
      } else {
        console.error('Stats fetch failed:', response);
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, [address]);

  useEffect(() => {
    if (isConnected && address) {
      fetchTodos();
      fetchStats();
    } else {
      setTodos([]);
      setStats(null);
    }
  }, [address, isConnected, fetchTodos, fetchStats]);

  const handleRefresh = () => {
    fetchTodos();
    fetchStats();
  };

  const handleResyncFromBlockchain = async () => {
    if (!provider || !chainId || !address) return;

    setIsSyncing(true);
    setError(null);

    try {
      const taskIds = await blockchainService.getUserTasks(provider, chainId, address);

      for (const taskId of taskIds) {
        try {
          await apiService.syncTodoFromBlockchain(chainId, taskId);
        } catch {
          // Continue syncing other tasks if one fails
        }
      }

      await fetchTodos();
      await fetchStats();
    } catch (err) {
      console.error('Resync error:', err);
      setError(err instanceof Error ? err.message : 'Failed to resync from blockchain');
    } finally {
      setIsSyncing(false);
    }
  };

  // Optimistic update handlers
  const handleOptimisticUpdate = useCallback((id: string, updates: Partial<Todo>) => {
    setTodos(prev => prev.map(todo =>
      todo._id === id ? { ...todo, ...updates } : todo
    ));
  }, []);

  const handleOptimisticRevert = useCallback(() => {
    // Refetch to get the original state
    fetchTodos();
  }, [fetchTodos]);

  // Filter todos based on selected filter
  const filteredTodos = useMemo(() => {
    return todos.filter((todo) => {
      if (filter === 'active') return !todo.completed && !todo.deleted;
      if (filter === 'completed') return todo.completed && !todo.deleted;
      return !todo.deleted;
    });
  }, [todos, filter]);

  // Paginate filtered todos
  const paginatedTodos = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredTodos.slice(start, start + pageSize);
  }, [filteredTodos, page, pageSize]);

  // Calculate total pages
  const totalPages = Math.ceil(filteredTodos.length / pageSize);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setPage(1);
  }, [filter]);

  if (!isConnected) {
    return <Landing />;
  }

  const filters = [
    { id: 'all' as const, name: 'All Tasks', count: todos.filter((t) => !t.deleted).length },
    { id: 'active' as const, name: 'Active', count: todos.filter((t) => !t.completed && !t.deleted).length },
    { id: 'completed' as const, name: 'Completed', count: todos.filter((t) => t.completed && !t.deleted).length },
  ];

  return (
    <div className="sheet flex-1">
      <div className="wrap py-10 lg:py-14">
        <div className="double-rule flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-6">
          <h1 className="text-4xl sm:text-5xl">Your Tasks</h1>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleResyncFromBlockchain}
              disabled={isSyncing || loading}
              className="btn btn-ghost btn-sm"
              title="Resync all tasks from the blockchain"
            >
              <SyncIcon size={16} />
              <span>{isSyncing ? 'Syncing...' : 'Resync'}</span>
            </button>
            <button type="button" onClick={handleRefresh} disabled={loading} className="btn btn-ghost btn-sm">
              <RefreshIcon size={16} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
        {isSyncing && <div className="seal-line mt-5" />}

        {stats && (
          <dl className="mt-8 grid grid-cols-2 gap-px border-y border-rule md:grid-cols-4">
            {[
              { name: 'Total Tasks', value: stats.total },
              { name: 'Active', value: stats.active },
              { name: 'Completed', value: stats.completed },
              { name: 'Completion Rate', value: `${stats.completionRate}%`, rate: Number(stats.completionRate) },
            ].map(({ name, value, rate }) => (
              <div
                key={name}
                className="flex flex-col-reverse justify-end gap-1.5 py-5 md:border-l md:border-rule md:pl-6 md:first:border-l-0 md:first:pl-0"
              >
                <dt className="text-ink-muted">{name}</dt>
                <dd className="numeral text-4xl">{value}</dd>
                {rate !== undefined && (
                  <div className="meter order-first mt-1 max-w-40" aria-hidden="true">
                    <span style={{ width: `${rate}%` }} />
                  </div>
                )}
              </div>
            ))}
          </dl>
        )}

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-20">
            <AddTodoForm onTodoCreated={handleRefresh} />
          </div>

          <section aria-label="Task ledger">
            <div className="flex flex-wrap gap-x-5 border-b sm:gap-x-7 border-rule-strong">
              {filters.map(({ id, name, count }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  aria-pressed={filter === id}
                  className="tab label"
                >
                  {name}
                  <span className="text-ink-subtle">{count}</span>
                </button>
              ))}
            </div>

            {error && (
              <p role="alert" className="notice mt-5 text-err">
                <AlertIcon />
                <span>{error}</span>
              </p>
            )}

            {loading ? (
              <div className="py-20">
                <LoadingSpinner size="lg" message="Loading your tasks from the blockchain..." variant="blockchain" />
              </div>
            ) : filteredTodos.length === 0 ? (
              <div className="py-16 sm:py-20">
                <h2 className="text-3xl">{EMPTY_STATES[filter].title}</h2>
                <p className="mt-3 max-w-md text-ink-muted">{EMPTY_STATES[filter].text}</p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-rule border-b border-rule">
                  {paginatedTodos.map((todo) => (
                    <TodoItem
                      key={todo._id}
                      todo={todo}
                      onTodoUpdated={handleRefresh}
                      onOptimisticUpdate={handleOptimisticUpdate}
                      onOptimisticRevert={handleOptimisticRevert}
                    />
                  ))}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-ink-muted">
                      Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, filteredTodos.length)} of {filteredTodos.length} tasks
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="btn btn-ghost btn-sm"
                      >
                        <ChevronLeftIcon size={15} />
                        Previous
                      </button>
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (page <= 3) {
                          pageNum = i + 1;
                        } else if (page >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = page - 2 + i;
                        }
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setPage(pageNum)}
                            aria-current={page === pageNum ? 'page' : undefined}
                            className="tab min-w-9 justify-center"
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages}
                        className="btn btn-ghost btn-sm"
                      >
                        Next
                        <ChevronRightIcon size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default TodoList;
