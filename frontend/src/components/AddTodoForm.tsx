import React, { useState, useRef, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { blockchainService } from '../services/blockchain';
import { apiService } from '../services/api';
import { HexagonPattern, DigitalGrid, ChainLinkPattern } from './patterns';
import { useNetworkTheme } from '../hooks/useNetworkTheme';
import { GlassCard } from './glass';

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

      <div className="flex items-center gap-3 sm:gap-4 mb-6 relative z-10">
        <div className="relative flex-shrink-0">
          <div
            className="absolute inset-0 rounded-xl blur-md opacity-50"
            style={{ background: networkTheme.gradient }}
          ></div>
          <div
            className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shadow-md transform hover:scale-110 hover:rotate-6 transition-all duration-300"
            style={{ background: networkTheme.gradient }}
          >
            <svg className="w-6 h-6 sm:w-7 sm:h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
          </div>
        </div>
        <h2
          className="text-xl sm:text-2xl font-bold bg-clip-text text-transparent"
          style={{ backgroundImage: networkTheme.gradient }}
        >
          Create New Task
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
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
          </div>
        </div>

        {/* Due Date Picker */}
        <div>
          <label htmlFor="due-date" className="block text-sm font-semibold text-gray-700 mb-2.5 flex items-center gap-2">
            <svg className="w-4 h-4" style={{ color: networkTheme.primaryColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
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
          <div className="bg-red-50 border-2 border-red-200 text-red-700 px-5 py-4 rounded-xl flex items-center gap-3 animate-fade-in">
            <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span className="text-sm font-medium">{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-green-50 border-2 border-green-200 text-green-700 px-5 py-4 rounded-xl flex items-center gap-3 animate-fade-in relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-green-100/50 via-emerald-100/50 to-green-100/50 animate-shimmer"></div>
            <svg className="w-5 h-5 flex-shrink-0 relative z-10 animate-scale-in" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span className="text-sm font-medium relative z-10 flex items-center gap-2">
              Task created successfully! Syncing with blockchain...
              <ChainLinkPattern count={2} animated={true} color="#059669" className="inline-flex" />
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={isCreating || !description.trim()}
          className="w-full text-white font-bold py-4 px-6 rounded-xl shadow-lg transform hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0 transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none disabled:hover:shadow-lg flex items-center justify-center gap-2.5 group"
          style={{
            background: networkTheme.gradient,
            boxShadow: `0 10px 40px ${networkTheme.glowColor}`,
          }}
        >
          {isCreating ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span className="text-base">{creatingPhase === 'ipfs' ? 'Storing description...' : 'Confirming on blockchain...'}</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              <span className="text-base">Add Task to Blockchain</span>
              <svg className="w-4 h-4 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </>
          )}
        </button>
      </form>
    </GlassCard>
  );
};

export default AddTodoForm;
