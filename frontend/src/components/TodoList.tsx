import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { apiService } from '../services/api';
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
  const { address, chainId, isConnected } = useWeb3();
  return <WalletTodos key={`${isConnected}-${address}-${chainId}`} />;
};

const WalletTodos: React.FC = () => {
  const { address, isConnected, chainId } = useWeb3();
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'deleted'>('all');
  const [search, setSearch] = useState('');
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'today' | 'week'>('all');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'dueDate' | 'alpha'>('newest');

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const includeDeleted = filter === 'deleted';
  useEffect(() => {
    if (!isConnected || !address || !chainId) return;
    let active = true;
    setLoading(true);
    setError(null);
    apiService.getTodosByAddress(address, true, includeDeleted, {
      chainId,
      search: query || undefined,
      dueFilter: dueFilter !== 'all' ? dueFilter : undefined,
      sort: sort !== 'newest' ? sort : undefined,
    }).then((response) => {
      if (!active) return;
      if (response.success && response.data) setTodos(response.data);
      else setError(response.error || 'Failed to fetch todos');
    }).catch((err) => {
      if (active) setError(err instanceof Error ? err.message : 'Failed to fetch todos');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [isConnected, address, chainId, includeDeleted, query, dueFilter, sort, revision]);

  useEffect(() => {
    if (!isConnected || !address || !chainId) return;
    let active = true;
    apiService.getUserStats(address, chainId).then((response) => {
      if (active) setStats(response.success && response.data ? response.data : null);
    }).catch(() => {
      if (active) setStats(null);
    });
    return () => { active = false; };
  }, [isConnected, address, chainId, revision]);

  const handleRefresh = useCallback(() => setRevision(value => value + 1), []);

  const handleResyncFromBlockchain = async () => {
    if (!chainId || !address) return;
    setIsSyncing(true);
    setError(null);
    setSyncWarning(null);
    try {
      // The backend pages through the authenticated owner's tasks, including trash.
      const result = await apiService.syncTodosBatchFromBlockchain(chainId);
      if (!result.success) throw new Error(result.error || 'Resync failed');
      if (result.skipped) setSyncWarning(`Could not sync ${result.skipped} tasks. Try Resync again.`);
      handleRefresh();
    } catch (err) {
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

  // Filter todos based on selected filter
  const filteredTodos = useMemo(() => {
    return todos.filter((todo) => {
      if (filter === 'deleted') return todo.deleted;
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

  useEffect(() => {
    setPage(current => Math.min(current, Math.max(1, totalPages)));
  }, [totalPages]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [filter, search, dueFilter, sort]);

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

        <div className="flex flex-wrap gap-3 mb-8 animate-slide-in relative z-10">
          <button
            onClick={() => setFilter('all')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 transform hover:scale-105 ${filter === 'all'
                ? 'gradient-primary text-white shadow-glow'
                : 'glass-effect text-gray-700 hover:shadow-glow-sm'
              }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              All Tasks
              <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${filter === 'all' ? 'bg-white/30' : 'bg-purple-100 text-purple-700'}`}>
                {todos.filter((t) => !t.deleted).length}
              </span>
            </span>
          </button>
          <button
            onClick={() => setFilter('active')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 transform hover:scale-105 ${filter === 'active'
                ? 'gradient-primary text-white shadow-glow'
                : 'glass-effect text-gray-700 hover:shadow-glow-sm'
              }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Active
              <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${filter === 'active' ? 'bg-white/30' : 'bg-blue-100 text-blue-700'}`}>
                {todos.filter((t) => !t.completed && !t.deleted).length}
              </span>
            </span>
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 transform hover:scale-105 ${filter === 'completed'
                ? 'gradient-primary text-white shadow-glow'
                : 'glass-effect text-gray-700 hover:shadow-glow-sm'
              }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Completed
              <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${filter === 'completed' ? 'bg-white/30' : 'bg-green-100 text-green-700'}`}>
                {todos.filter((t) => t.completed && !t.deleted).length}
              </span>
            </span>
          </button>
          <button
            onClick={() => setFilter('deleted')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 transform hover:scale-105 ${filter === 'deleted'
                ? 'gradient-primary text-white shadow-glow'
                : 'glass-effect text-gray-700 hover:shadow-glow-sm'
              }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Trash
              {includeDeleted && <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-white/30">
                {todos.filter((t) => t.deleted).length}
              </span>}
            </span>
          </button>
        </div>

        {/* Search, Due-Date Filter, and Sort Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 relative z-10">
          <input
            type="search"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="px-4 py-2.5 rounded-xl glass-effect text-sm text-gray-700 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <select
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value as 'all' | 'overdue' | 'today' | 'week')}
            aria-label="Filter by due date"
            className="px-4 py-2.5 rounded-xl glass-effect text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="all">All Due Dates</option>
            <option value="overdue">Overdue</option>
            <option value="today">Due Today</option>
            <option value="week">Due in Next 7 Days</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'oldest' | 'dueDate' | 'alpha')}
            aria-label="Sort tasks"
            className="px-4 py-2.5 rounded-xl glass-effect text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="dueDate">Due Date</option>
            <option value="alpha">Alphabetical</option>
          </select>
        </div>

        {syncWarning && <p role="status" className="mb-4 text-amber-700">{syncWarning}</p>}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 relative z-10">
            {error}
          </div>
        )}

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-20">
            <AddTodoForm onTodoCreated={handleRefresh} />
          </div>
        ) : filteredTodos.length === 0 ? (
          <div className="glass-effect rounded-2xl shadow-glow p-12 text-center animate-scale-in relative overflow-hidden">
            <HexagonPattern opacity={0.06} size={40} className="rounded-2xl" />
            <DigitalGrid opacity={0.04} gridSize={35} className="rounded-2xl" />
            <div className="w-32 h-32 mx-auto mb-6 gradient-primary rounded-3xl flex items-center justify-center shadow-glow-sm animate-float relative z-10">
              {filter === 'all' ? (
                <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              ) : filter === 'active' ? (
                <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              ) : (
                <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <h3 className="text-2xl font-bold text-gray-800 mb-3 relative z-10">
              {filter === 'all'
                ? '🎉 Ready to Start!'
                : filter === 'active'
                  ? '✨ All Caught Up!'
                  : filter === 'deleted'
                    ? '🗑️ Trash is Empty'
                    : '🎯 No Completed Tasks Yet'}
            </h3>
            <p className="text-gray-600 text-lg max-w-md mx-auto relative z-10">
              {filter === 'all'
                ? 'Create your first task above and start managing your todos on the blockchain!'
                : filter === 'active'
                  ? 'You have no active tasks. Great work! Create a new one or check completed tasks.'
                  : filter === 'deleted'
                    ? 'Deleted tasks will appear here so you can restore them anytime.'
                    : 'Complete some tasks to see them here. Keep going!'}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-4 animate-slide-in relative z-10">
              {paginatedTodos.map((todo, index) => (
                <div
                  key={todo._id}
                  className="animate-slide-in"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <TodoItem
                    todo={todo}
                    onTodoUpdated={handleRefresh}
                    onOptimisticUpdate={handleOptimisticUpdate}
                    onOptimisticRevert={handleRefresh}
                  />
                </div>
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
