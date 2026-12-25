import React, { useState, useRef, useEffect } from 'react';
import { CheckIcon, CopyIcon } from './ui/Icons';

interface CopyButtonProps {
  text: string;
  displayText?: string;
  className?: string;
  showIcon?: boolean;
  variant?: 'icon' | 'text' | 'both';
}

const CopyButton: React.FC<CopyButtonProps> = ({
  text,
  displayText,
  className = '',
  showIcon = true,
  variant = 'both',
}) => {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    []
  );

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);

      // Reset copied state after 2 seconds
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`relative inline-flex min-h-6 min-w-6 items-center justify-center gap-2 text-ink-muted transition-colors hover:text-copper ${className}`}
      title={copied ? 'Copied!' : 'Click to copy'}
    >
      {(variant === 'text' || variant === 'both') && displayText && (
        <span className="font-mono text-[0.9em]">{displayText}</span>
      )}

      {(variant === 'icon' || variant === 'both') && showIcon && (
        <span className={copied ? 'text-ok' : undefined}>
          {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
        </span>
      )}

      {copied && (
        <span
          role="status"
          className="house enter pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap border border-rule-strong px-2.5 py-1 text-xs text-ok"
          style={{ background: 'var(--panel-solid)' }}
        >
          Copied!
        </span>
      )}
    </button>
  );
};

export default CopyButton;
