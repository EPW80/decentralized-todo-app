import React from 'react';
import { useNetworkTheme } from '../../hooks/useNetworkTheme';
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

interface TransactionHashProps {
  chainId: number | null;
  txHash: string;
  color: string;
}

// Links to the chain's block explorer, or shows plain text if it has none
const TransactionHash: React.FC<TransactionHashProps> = ({ chainId, txHash, color }) => {
  const explorerTxUrl = getExplorerTxUrl(chainId, txHash);
  const className = 'text-xs font-medium flex items-center gap-1 px-2 py-1 rounded-lg';
  const style = { backgroundColor: `${color}20`, color };
  const shortHash = (
    <span className="font-mono">
      {txHash.substring(0, 6)}...{txHash.substring(txHash.length - 4)}
    </span>
  );

  if (!explorerTxUrl) {
    return <span className={className} style={style}>{shortHash}</span>;
  }

  return (
    <a
      href={explorerTxUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`${className} transition-colors hover:underline`}
      style={style}
    >
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
      </svg>
      {shortHash}
    </a>
  );
};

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

              {/* Event Card */}
              <div
                className={`flex-1 rounded-xl p-4 transition-all duration-300 ${
                  isCurrent ? 'shadow-md' : 'shadow-sm'
                }`}
                style={{
                  backgroundColor: `${stageColor}10`,
                  border: `2px solid ${stageColor}${isCurrent ? '60' : '30'}`,
                }}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4
                      className="text-sm font-bold mb-1"
                      style={{ color: stageColor }}
                    >
                      {getStageLabel(event.stage)}
                    </h4>
                    <p className="text-sm text-gray-700">{event.message}</p>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <p className="text-xs font-semibold text-gray-900">
                      {formatTime(event.timestamp)}
                    </p>
                    <p className="text-xs text-gray-600">{getTimeDiff(event.timestamp)}</p>
                  </div>
                </div>

                {/* Additional Details */}
                {(event.txHash || event.blockNumber) && (
                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-200">
                    {event.txHash && (
                      <TransactionHash chainId={chainId} txHash={event.txHash} color={stageColor} />
                    )}
                    {event.blockNumber && (
                      <span
                        className="text-xs font-medium px-2 py-1 rounded-lg flex items-center gap-1"
                        style={{
                          backgroundColor: `${stageColor}20`,
                          color: stageColor,
                        }}
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        Block #{event.blockNumber.toLocaleString()}
                      </span>
                    )}
                  </div>
                )}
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
