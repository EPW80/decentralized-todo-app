import React from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  fullScreen?: boolean;
  variant?: 'default' | 'blockchain';
}

const sizeClasses = {
  sm: 'w-6 h-6',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
};

const textSizeClasses = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
  xl: 'text-lg',
};

/**
 * Reusable loading spinner component
 * Supports different sizes, messages, and respects reduced motion preferences.
 * The `blockchain` variant adds a second, fixed ring, like a seal being turned.
 */
const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  message,
  fullScreen = false,
  variant = 'default',
}) => {
  const prefersReducedMotion = useReducedMotion();

  const spinner = (
    <div className="flex flex-col items-center justify-center gap-4">
      <div className="relative">
        <div
          className={`${sizeClasses[size]} rounded-full border-2 border-rule border-t-metal ${
            prefersReducedMotion ? '' : 'animate-spin'
          }`}
          role="status"
          aria-label="Loading"
        >
          <span className="sr-only">Loading...</span>
        </div>
        {variant === 'blockchain' && (
          <div className="absolute inset-[18%] rounded-full border border-rule-strong" aria-hidden="true" />
        )}
      </div>

      {message && (
        <p className={`${textSizeClasses[size]} max-w-xs text-center text-ink-muted`} role="status" aria-live="polite">
          {message}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="house fixed inset-0 z-50 flex items-center justify-center bg-black/80">{spinner}</div>
    );
  }

  return spinner;
};

export default LoadingSpinner;
