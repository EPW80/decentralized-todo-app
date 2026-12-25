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
  const networkTheme = useNetworkTheme();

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

  return (
    <GlassCard
      layered={true}
      depth="lg"
      hover3d={true}
      glow={true}
      glowIntensity="normal"
      className="animate-slide-in overflow-hidden"
    >
      {/* Background patterns */}
      <HexagonPattern opacity={0.04} size={35} className="rounded-3xl" />
      <DigitalGrid opacity={0.03} gridSize={30} className="rounded-3xl" />

  return (
    <div className="panel ticks px-6 pb-6 pt-9 sm:px-7 sm:pb-7">
      <h2 className="text-3xl">Create New Task</h2>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <div className="relative group">
            <textarea
              id="todo-description"
              autoFocus={new URLSearchParams(window.location.search).get('action') === 'new'}
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder="What needs to be done? ✨"
              className="w-full px-5 py-4 border-2 rounded-xl focus:ring-4 transition-all duration-300 resize-none text-gray-700 placeholder-gray-400 shadow-sm hover:shadow-md focus:shadow-lg bg-white/90 backdrop-blur-sm"
              style={{
                borderColor: `${networkTheme.primaryColor}33`,
              }}
              rows={3}
              maxLength={500}
              disabled={isCreating}
              aria-label="Task description"
            />
          </div>
          <div className="flex justify-between items-center mt-3 px-1">
            <span className="text-xs font-medium text-gray-500 flex items-center gap-1.5">
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                style={{ color: networkTheme.primaryColor }}
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Press enter to create
            </span>
            <span className={`text-sm font-semibold transition-colors duration-200 ${description.length > 450 ? 'text-red-500' : description.length > 400 ? 'text-yellow-500' : 'text-gray-500'}`}>
              {description.length}/500
            </span>
            <span className={`tabular-nums ${remainingTone}`}>{description.length}/500</span>
          </div>
        </div>

        <div>
          <label htmlFor="due-date" className="mb-2 block font-medium">
            Due Date (Optional)
          </label>
          <div className="relative group">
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
              className="w-full px-5 py-3.5 border-2 rounded-xl focus:ring-4 transition-all duration-300 text-gray-700 shadow-sm hover:shadow-md focus:shadow-lg bg-white/90 backdrop-blur-sm"
              style={{
                borderColor: `${networkTheme.primaryColor}33`,
              }}
              disabled={isCreating}
              aria-label="Due date"
            />
          </div>
          {dueDate && (
            <p className="mt-2 text-xs text-gray-600 px-1 flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: networkTheme.primaryColor }}>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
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
