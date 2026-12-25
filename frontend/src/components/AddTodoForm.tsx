import React, { useState, useRef, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { blockchainService } from '../services/blockchain';
import { apiService } from '../services/api';
import { AlertIcon, CheckIcon } from './ui/Icons';

interface AddTodoFormProps {
  onTodoCreated: () => void;
}

/**
 * Parse a YYYY-MM-DD date input value as local end-of-day (23:59:59)
 * so today's date stays in the future on-chain and renders on the same calendar day.
 */
function parseLocalEndOfDay(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999);
}

const AddTodoForm: React.FC<AddTodoFormProps> = ({ onTodoCreated }) => {
  const { provider, chainId } = useWeb3();
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [creatingPhase, setCreatingPhase] = useState<'ipfs' | 'blockchain' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const submitTodo = async () => {
    if (!description.trim()) {
      setError('Please enter a task description');
      return;
    }

    if (description.length > 500) {
      setError('Description must be 500 characters or less');
      return;
    }

    if (!provider || !chainId) {
      setError('Please connect your wallet');
      return;
    }

    // Check if the network is supported
    if (!blockchainService.isSupportedNetwork(chainId)) {
      const networkNames: Record<number, string> = {
        31337: 'Localhost',
        11155111: 'Sepolia',
        80002: 'Polygon Amoy',
        421614: 'Arbitrum Sepolia',
        11155420: 'Optimism Sepolia',
      };
      const supportedNetworks = Object.values(networkNames).join(', ');
      setError(`Unsupported network. Please switch to one of: ${supportedNetworks}`);
      return;
    }

    setIsCreating(true);
    setCreatingPhase('ipfs');
    setError(null);
    setSuccess(false);

    try {
      const dueDateObj = dueDate ? parseLocalEndOfDay(dueDate) : null;
      const result = await blockchainService.createTask(
        provider,
        chainId,
        description.trim(),
        dueDateObj,
        (phase) => setCreatingPhase(phase),
      );

      // Deterministically sync the newly created task before refreshing the list
      if (result.taskId) {
        try {
          await apiService.syncTodoFromBlockchain(chainId, result.taskId);
        } catch (syncError) {
          console.error('Post-create sync error:', syncError);
        }
      }

      setSuccess(true);
      setDescription('');
      setDueDate('');
      onTodoCreated();

      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
      successTimerRef.current = setTimeout(() => setSuccess(false), 3000);
    } catch (err: unknown) {
      console.error('Error creating task:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to create task';

      if (errorMessage.includes('Contract not available')) {
        setError('Contract is not deployed on this network. Please switch to a supported network.');
      } else if (errorMessage.includes('user rejected')) {
        setError('Transaction was rejected. Please try again.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsCreating(false);
      setCreatingPhase(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitTodo();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!isCreating && description.trim()) {
        e.currentTarget.form?.requestSubmit();
      }
    }
  };

  const remainingTone =
    description.length > 450 ? 'text-err' : description.length > 400 ? 'text-warn' : 'text-ink-subtle';

  return (
    <div className="panel ticks px-6 pb-6 pt-9 sm:px-7 sm:pb-7">
      <h2 className="text-3xl">Create New Task</h2>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <textarea
            id="todo-description"
            autoFocus={new URLSearchParams(window.location.search).get('action') === 'new'}
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder="What needs to be done?"
            className="field block resize-none"
            rows={4}
            maxLength={500}
            disabled={isCreating}
            aria-label="Task description"
            aria-describedby="todo-description-note"
          />
          <div className="mt-2 flex items-start justify-between gap-4 text-sm">
            <span id="todo-description-note" className="text-ink-muted">
              Anyone can read what you write here.
            </span>
            <span className={`tabular-nums ${remainingTone}`}>{description.length}/500</span>
          </div>
        </div>

        <div>
          <label htmlFor="due-date" className="mb-2 block font-medium">
            Due Date (Optional)
          </label>
          <input
            type="date"
            id="due-date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            min={(() => {
              const now = new Date();
              const y = now.getFullYear();
              const m = String(now.getMonth() + 1).padStart(2, '0');
              const d = String(now.getDate()).padStart(2, '0');
              return `${y}-${m}-${d}`;
            })()}
            className="field"
            disabled={isCreating}
            aria-label="Due date"
          />
          {dueDate && (
            <p className="mt-2 text-sm text-ink-muted">
              Task will be due on {parseLocalEndOfDay(dueDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="notice text-err">
            <AlertIcon />
            <span>{error}</span>
          </p>
        )}

        {success && (
          <p role="status" className="notice text-ok">
            <CheckIcon />
            <span>Task created successfully! Syncing with blockchain...</span>
          </p>
        )}

        <button type="submit" disabled={isCreating || !description.trim()} className="btn btn-foil w-full">
          {isCreating
            ? creatingPhase === 'ipfs'
              ? 'Storing description...'
              : 'Confirming on blockchain...'
            : 'Add Task to Blockchain'}
        </button>
        {isCreating && <div className="seal-line" />}
      </form>
    </div>
  );
};

export default AddTodoForm;
