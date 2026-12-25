import React from 'react';
import { getExplorerTxUrl } from '../../config/chains';
import type { TransactionStage } from '../../types/transaction';
import { getStageLabel } from '../../types/transaction';
import { STAGE_TONES } from './tones';

interface TimelineEvent {
  stage: TransactionStage;
  timestamp: number;
  message: string;
  txHash?: string;
  blockNumber?: number;
}

interface TransactionTimelineProps {
  events: TimelineEvent[];
  currentStage: TransactionStage;
  /** Chain the transaction was sent on; selects the block explorer */
  chainId: number | null;
  compact?: boolean;
}

const TransactionTimeline: React.FC<TransactionTimelineProps> = ({
  events,
  currentStage,
  chainId,
  compact = false,
}) => {
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getTimeDiff = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    if (seconds > 10) return `${seconds}s ago`;
    return 'just now';
  };

  return (
    <ol className="relative">
      {events.map((event, index) => {
        const isCurrent = event.stage === currentStage;
        const isLast = index === events.length - 1;
        const explorerTxUrl = event.txHash ? getExplorerTxUrl(chainId, event.txHash) : null;

        return (
          <li
            key={index}
            aria-current={isCurrent ? 'step' : undefined}
            className={`relative pl-8 ${isLast ? '' : compact ? 'pb-3' : 'pb-7'}`}
          >
            {!isLast && <span className="absolute bottom-0 left-[7px] top-4 w-px bg-rule-strong" aria-hidden="true" />}
            <span className="lamp absolute left-1 top-[0.55em]" style={{ color: STAGE_TONES[event.stage] }} />

            <div className="flex items-baseline justify-between gap-4">
              <p className={isCurrent ? 'font-medium' : ''}>{compact ? event.message : getStageLabel(event.stage)}</p>
              <p className="flex-none text-sm tabular-nums text-ink-muted">{getTimeDiff(event.timestamp)}</p>
            </div>

            {!compact && (
              <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[0.9375rem] text-ink-muted">
                <span>{event.message}</span>
                <span className="text-sm tabular-nums">{formatTime(event.timestamp)}</span>
              </div>
            )}

            {!compact && (event.txHash || event.blockNumber) && (
              <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
                {event.txHash && (explorerTxUrl ? (
                  <a
                    href={explorerTxUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link font-mono text-sm"
                  >
                    {event.txHash.substring(0, 6)}...{event.txHash.substring(event.txHash.length - 4)}
                  </a>
                ) : (
                  <span className="font-mono text-sm">
                    {event.txHash.substring(0, 6)}...{event.txHash.substring(event.txHash.length - 4)}
                  </span>
                ))}
                {event.blockNumber && <span className="text-ink-muted">Block {event.blockNumber.toLocaleString()}</span>}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default TransactionTimeline;
