import React from 'react';

interface ErrorFallbackProps {
  error: Error;
  resetErrorBoundary?: () => void;
  componentStack?: string;
}

const ErrorDetail: React.FC<{ name: string; children: string }> = ({ name, children }) => (
  <div>
    <p className="mb-1.5 font-medium">{name}</p>
    <pre className="max-h-44 overflow-auto border border-rule p-3 text-xs leading-relaxed text-ink-muted" style={{ background: 'var(--well)' }}>
      {children}
    </pre>
  </div>
);

/**
 * Error fallback UI component
 * Displays when an error is caught by ErrorBoundary
 */
const ErrorFallback: React.FC<ErrorFallbackProps> = ({ error, resetErrorBoundary, componentStack }) => (
  <div className="house flex flex-1 items-center">
    <div className="wrap max-w-3xl py-20">
      <h1 className="text-4xl sm:text-5xl">Something went wrong</h1>
      <p className="mt-5 max-w-xl text-lg text-ink-muted">
        This page stopped working. Anything already confirmed on the blockchain is safe; try again, or go back
        to your tasks.
      </p>

      <div className="mt-8 flex flex-wrap gap-4">
        {resetErrorBoundary && (
          <button type="button" onClick={resetErrorBoundary} className="btn btn-foil">
            Try Again
          </button>
        )}
        <button type="button" onClick={() => (window.location.href = '/')} className="btn btn-ghost">
          Go to Home
        </button>
      </div>

      {import.meta.env.DEV && (
        <div className="mt-10 space-y-5 border-t border-rule pt-6">
          <h2 className="text-2xl">Error details (development only)</h2>
          <ErrorDetail name="Message">{error.message}</ErrorDetail>
          {error.stack && <ErrorDetail name="Stack trace">{error.stack}</ErrorDetail>}
          {componentStack && <ErrorDetail name="Component stack">{componentStack}</ErrorDetail>}
        </div>
      )}

      <p className="mt-10 border-t border-rule pt-5 text-ink-muted">
        If it keeps happening,{' '}
        <a
          href="https://github.com/EPW80/decentralized-todo-app/issues"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          report an issue
        </a>
        .
      </p>
    </div>
  </div>
);

export default ErrorFallback;
