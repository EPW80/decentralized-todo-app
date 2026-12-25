import React, { useState, useRef, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { blockchainService } from '../services/blockchain';
import { apiService } from '../services/api';
import { getNetworkTheme } from '../config/networkThemes';
import { getExplorerTxUrl } from '../config/chains';
import Tooltip from './Tooltip';
import CopyButton from './CopyButton';
import { AlertIcon, CalendarIcon, CheckIcon, CloseIcon, EditIcon, ExternalIcon, RestoreIcon, TrashIcon } from './ui/Icons';
import type { Todo } from '../types/todo';
import { toErrorMessage } from '../types/error';

interface TodoItemProps {
  todo: Todo;
  onTodoUpdated: () => void;
  onOptimisticUpdate?: (id: string, updates: Partial<Todo>) => void;
  onOptimisticRevert?: (id: string) => void;
}

const TodoItem: React.FC<TodoItemProps> = ({
  todo,
  onTodoUpdated,
  onOptimisticUpdate,
  onOptimisticRevert
}) => {
  const { provider, chainId, switchNetwork } = useWeb3();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localTodo, setLocalTodo] = useState<Todo>(todo);
  const [isEditing, setIsEditing] = useState(false);
  const [editDescription, setEditDescription] = useState(todo.description);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Get the theme for the network this todo was created on
  const todoNetworkTheme = getNetworkTheme(todo.chainId);
  const explorerTxUrl = getExplorerTxUrl(localTodo.chainId, localTodo.transactionHash);
  const isOnDifferentNetwork = chainId !== todo.chainId;

  // Update local state when prop changes
  React.useEffect(() => {
    setLocalTodo(todo);
    setEditDescription(todo.description);
  }, [todo]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [isEditing]);

  // Get due date status and styling
  const getDueDateStatus = (): { color: string; label: string } => {
    if (!localTodo.dueDate) {
      return { color: '', label: '' };
    }

    const now = new Date();
    const dueDate = new Date(localTodo.dueDate);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dueDateDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());

    if (dueDateDay < today) {
      return { color: 'text-err', label: 'Overdue' };
    } else if (dueDateDay.getTime() === today.getTime()) {
      return { color: 'text-warn', label: 'Due Today' };
    } else {
      return { color: 'text-ink', label: 'Upcoming' };
    }
  };

  const dueDateInfo = getDueDateStatus();

  const formatDueDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
  };

  const syncAfterTx = async () => {
    try {
      await apiService.syncTodoFromBlockchain(todo.chainId, todo.blockchainId);
    } catch {
      // Background event listener or SyncMonitor will reconcile if immediate sync fails
    }
    onTodoUpdated();
  };

  const handleComplete = async () => {
    if (!provider || !chainId) {
      setError('Please connect your wallet');
      return;
    }

    if (chainId !== todo.chainId) {
      setError(`Please switch to ${todoNetworkTheme.name} to complete this task`);
      return;
    }

    // Prevent duplicate clicks or completing already completed tasks
    if (isProcessing || localTodo.completed || localTodo.deleted) {
      return;
    }

    setIsProcessing(true);
    setError(null);

    // Optimistic update - update UI immediately
    const now = new Date().toISOString();
    const optimisticUpdate = {
      completed: true,
      blockchainCompletedAt: now,
      syncStatus: 'pending' as const,
    };

    setLocalTodo(prev => ({ ...prev, ...optimisticUpdate }));

    // Notify parent component for optimistic update
    if (onOptimisticUpdate) {
      onOptimisticUpdate(todo._id, optimisticUpdate);
    }

    try {
      await blockchainService.completeTask(provider, todo.chainId, todo.blockchainId);
      await syncAfterTx();
    } catch (err: unknown) {
      console.error('Error completing task:', err);
      setError(toErrorMessage(err) || 'Failed to complete task');

      // Revert optimistic update on error
      setLocalTodo(todo);
      if (onOptimisticRevert) {
        onOptimisticRevert(todo._id);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = async () => {
    if (!provider || !chainId) {
      setError('Please connect your wallet');
      return;
    }

    if (chainId !== todo.chainId) {
      setError(`Please switch to ${todoNetworkTheme.name} to delete this task`);
      return;
    }

    // Prevent duplicate clicks or deleting already deleted tasks
    if (isProcessing || localTodo.deleted) {
      return;
    }

    if (!confirm('Are you sure you want to delete this task?')) {
      return;
    }

    setIsProcessing(true);
    setError(null);

    // Optimistic update - mark as deleted immediately
    const optimisticUpdate = {
      deleted: true,
      syncStatus: 'pending' as const,
    };

    setLocalTodo(prev => ({ ...prev, ...optimisticUpdate }));

    // Notify parent component for optimistic update
    if (onOptimisticUpdate) {
      onOptimisticUpdate(todo._id, optimisticUpdate);
    }

    try {
      await blockchainService.deleteTask(provider, todo.chainId, todo.blockchainId);
      await syncAfterTx();
    } catch (err: unknown) {
      console.error('Error deleting task:', err);
      setError(toErrorMessage(err) || 'Failed to delete task');

      // Revert optimistic update on error
      setLocalTodo(todo);
      if (onOptimisticRevert) {
        onOptimisticRevert(todo._id);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEdit = () => {
    if (isOnDifferentNetwork) {
      setError(`Please switch to ${todoNetworkTheme.name} to edit this task`);
      return;
    }
    setIsEditing(true);
    setEditDescription(localTodo.description);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditDescription(localTodo.description);
    setError(null);
  };

  const handleSaveEdit = async () => {
    if (!provider || !chainId) {
      setError('Please connect your wallet');
      return;
    }

    if (chainId !== todo.chainId) {
      setError(`Please switch to ${todoNetworkTheme.name} to update this task`);
      return;
    }

    const trimmedDescription = editDescription.trim();
    if (!trimmedDescription) {
      setError('Description cannot be empty');
      return;
    }

    if (trimmedDescription === localTodo.description) {
      setIsEditing(false);
      return;
    }

    setIsProcessing(true);
    setError(null);

    // Optimistic update
    const optimisticUpdate = {
      description: trimmedDescription,
      syncStatus: 'pending' as const,
    };

    setLocalTodo(prev => ({ ...prev, ...optimisticUpdate }));
    if (onOptimisticUpdate) {
      onOptimisticUpdate(todo._id, optimisticUpdate);
    }

    try {
      await blockchainService.updateTask(provider, todo.chainId, todo.blockchainId, trimmedDescription);
      setIsEditing(false);
      await syncAfterTx();
    } catch (err: unknown) {
      console.error('Error updating task:', err);
      setError(toErrorMessage(err) || 'Failed to update task');

      setLocalTodo(todo);
      if (onOptimisticRevert) {
        onOptimisticRevert(todo._id);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestore = async () => {
    if (!provider || !chainId) {
      setError('Please connect your wallet');
      return;
    }

    if (chainId !== todo.chainId) {
      setError(`Please switch to ${todoNetworkTheme.name} to restore this task`);
      return;
    }

    if (isProcessing) return;

    setIsProcessing(true);
    setError(null);

    // Optimistic update
    const optimisticUpdate = {
      deleted: false,
      syncStatus: 'pending' as const,
    };

    setLocalTodo(prev => ({ ...prev, ...optimisticUpdate }));
    if (onOptimisticUpdate) {
      onOptimisticUpdate(todo._id, optimisticUpdate);
    }

    try {
      await blockchainService.restoreTask(provider, todo.chainId, todo.blockchainId);
      await syncAfterTx();
    } catch (err: unknown) {
      console.error('Error restoring task:', err);
      setError(toErrorMessage(err) || 'Failed to restore task');

      setLocalTodo(todo);
      if (onOptimisticRevert) {
        onOptimisticRevert(todo._id);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSaveEdit();
    } else if (e.key === 'Escape') {
      handleCancelEdit();
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const syncTone = { synced: 'text-ok', pending: 'text-warn', error: 'text-err' }[localTodo.syncStatus] ?? 'text-ink-subtle';

  return (
    <div className="relative py-5">
      <div className="flex items-start gap-4">
        <div className="relative mt-0.5 h-6 w-6 flex-none">
          <input
            type="checkbox"
            checked={localTodo.completed}
            onChange={handleComplete}
            disabled={isProcessing || localTodo.completed || localTodo.deleted}
            aria-label={`Complete task ${localTodo.blockchainId}`}
            className="absolute inset-0 cursor-pointer appearance-none border border-rule-strong transition-colors enabled:hover:border-copper disabled:cursor-not-allowed"
            style={localTodo.completed ? { background: 'var(--foil)' } : undefined}
          />
          {localTodo.completed && (
            <CheckIcon size={18} strokeWidth={2} className="pointer-events-none absolute inset-0 m-auto text-[var(--foil-ink)]" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          {/* Description - Inline Edit Mode */}
          {isEditing ? (
            <div className="flex items-center gap-1">
              <input
                ref={editInputRef}
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={500}
                disabled={isProcessing}
                className="field mr-1 min-w-0 flex-1 py-2"
                placeholder="Enter task description..."
                aria-label="Task description"
              />
              <button type="button" onClick={handleSaveEdit} disabled={isProcessing} className="icon-btn text-ok" title="Save changes">
                <CheckIcon />
              </button>
              <button type="button" onClick={handleCancelEdit} disabled={isProcessing} className="icon-btn" title="Cancel">
                <CloseIcon />
              </button>
            </div>
          ) : (
            <p
              className={`text-lg leading-snug [overflow-wrap:anywhere] ${
                localTodo.completed ? 'text-ink-subtle line-through decoration-1' : 'font-medium'
              }`}
            >
              {localTodo.description}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[0.9375rem] text-ink-muted">
            {localTodo.dueDate && (
              <span className={`inline-flex items-center gap-1.5 ${dueDateInfo.color}`}>
                <CalendarIcon size={16} />
                {dueDateInfo.label}: {formatDueDate(localTodo.dueDate)}
              </span>
            )}
            <span className="min-[360px]:whitespace-nowrap">Created {formatDate(localTodo.blockchainCreatedAt)}</span>
            {localTodo.completed && localTodo.blockchainCompletedAt && (
              <span className="min-[360px]:whitespace-nowrap">Done {formatDate(localTodo.blockchainCompletedAt)}</span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[0.9375rem] text-ink-muted">
            <span className="inline-flex items-center gap-2.5 pl-[3px]" title={`Created on ${todoNetworkTheme.name}`}>
              <span className="lamp" style={{ color: todoNetworkTheme.primaryColor }} />
              {todoNetworkTheme.name}
            </span>

            {isOnDifferentNetwork && (
              <button
                type="button"
                onClick={() => switchNetwork(todo.chainId)}
                className="inline-flex items-center gap-1.5 text-warn underline-offset-2 hover:underline"
                title={`Switch wallet to ${todoNetworkTheme.name}`}
              >
                <AlertIcon size={16} />
                Switch to {todoNetworkTheme.name}
              </button>
            )}

            <span className={`capitalize ${syncTone}`}>{localTodo.syncStatus}</span>

            <Tooltip content="Task number in the contract" position="top" delay={200}>
              <span className="font-mono text-sm">#{localTodo.blockchainId}</span>
            </Tooltip>

            {explorerTxUrl && (
              <span className="inline-flex items-center gap-1">
                <Tooltip
                  content={<span className="font-mono text-xs">{localTodo.transactionHash}</span>}
                  position="top"
                  delay={200}
                >
                  <a
                    href={explorerTxUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link inline-flex items-center gap-1.5"
                  >
                    View TX
                    <ExternalIcon size={14} />
                  </a>
                </Tooltip>
                <CopyButton text={localTodo.transactionHash} variant="icon" />
              </span>
            )}
          </div>
        </div>

        <div className="-mr-2 -mt-2 flex flex-none flex-col sm:flex-row">
          {!localTodo.completed && !localTodo.deleted && !isEditing && (
            <button type="button" onClick={handleEdit} disabled={isProcessing} className="icon-btn" title="Edit task">
              <EditIcon />
            </button>
          )}

          {/* Restore Button - Only shown for deleted tasks */}
          {localTodo.deleted ? (
            <button type="button" onClick={handleRestore} disabled={isProcessing} className="icon-btn" title="Restore task">
              <RestoreIcon />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isProcessing}
              className="icon-btn enabled:hover:border-err enabled:hover:text-err"
              title="Delete task"
            >
              <TrashIcon />
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="notice mt-4 text-err">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}

      {isProcessing && (
        <div className="mt-4 pl-10" role="status">
          <p className="mb-2 text-[0.9375rem] text-copper">Processing transaction on blockchain...</p>
          <div className="seal-line" />
        </div>
      )}
    </div>
  );
};

export default TodoItem;
