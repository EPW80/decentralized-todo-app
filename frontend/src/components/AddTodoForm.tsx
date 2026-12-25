import React, { useState } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { blockchainService } from '../services/blockchain';
import { apiService } from '../services/api';
import { AlertIcon, CheckIcon } from './ui/Icons';

interface AddTodoFormProps {
  onTodoCreated: () => void;
}

const AddTodoForm: React.FC<AddTodoFormProps> = ({ onTodoCreated }) => {
  const { provider, chainId } = useWeb3();
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [creatingPhase, setCreatingPhase] = useState<'ipfs' | 'blockchain' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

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
      const supportedNetworks = Object.entries(networkNames)
        .map(([_, name]) => name)
        .join(', ');
      setError(`Unsupported network. Please switch to one of: ${supportedNetworks}`);
      return;
    }

    setIsCreating(true);
    setCreatingPhase('ipfs');
    setError(null);
    setSuccess(false);

    try {
      // Create task on blockchain with optional due date
      // Phase 1: IPFS upload happens inside createTask
      // Phase 2: Blockchain transaction
      const dueDateObj = dueDate ? new Date(dueDate) : null;
      setCreatingPhase('blockchain');
      const result = await blockchainService.createTask(provider, chainId, description, dueDateObj);

      // Backend will automatically sync via event listener
      // But we can also manually trigger sync if needed
      if (result.taskId) {
        setTimeout(async () => {
          try {
            await apiService.syncTodoFromBlockchain(chainId, result.taskId!);
          } catch (syncError) {
            console.error('Background sync error:', syncError);
          }
        }, 2000);
      }

      setSuccess(true);
      setDescription('');
      setDueDate('');

      // Wait for backend to process the blockchain event before refreshing
      setTimeout(() => {
        onTodoCreated();
      }, 3000);

      setTimeout(() => setSuccess(false), 3000);
    } catch (err: unknown) {
      console.error('Error creating task:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to create task';

      // Provide helpful error messages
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

  const remainingTone =
    description.length > 450 ? 'text-err' : description.length > 400 ? 'text-warn' : 'text-ink-subtle';

  return (
    <div className="panel ticks px-6 pb-6 pt-9 sm:px-7 sm:pb-7">
      <h2 className="text-3xl">Create New Task</h2>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <textarea
            id="todo-description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
            min={new Date().toISOString().split('T')[0]}
            className="field"
            disabled={isCreating}
            aria-label="Due date"
          />
          {dueDate && (
            <p className="mt-2 text-sm text-ink-muted">
              Task will be due on {new Date(dueDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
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
