import React from 'react';
import type { TransactionStage } from '../../types/transaction';
import { getStageProgress, getStageLabel } from '../../types/transaction';
import { STAGE_TONES } from './tones';
import ChainConfirmation from './ChainConfirmation';
import { AlertIcon, CheckIcon } from '../ui/Icons';

interface ConfirmationProgressProps {
  stage: TransactionStage;
  confirmations: number;
  requiredConfirmations: number;
  blockNumber?: number;
  showDetails?: boolean;
}

const STAGES: TransactionStage[] = ['initiated', 'pending', 'confirming', 'confirmed', 'synced'];

const ConfirmationProgress: React.FC<ConfirmationProgressProps> = ({
  stage,
  confirmations,
  requiredConfirmations,
  blockNumber,
  showDetails = true,
}) => {
  const progress = getStageProgress(stage);

  return (
    <div>
      <p className="flex items-center gap-3">
        <span className="lamp ml-1" style={{ color: STAGE_TONES[stage] }} />
        <span className="text-ink-muted">Status</span>
        <span className="leader" />
        <span className="font-medium">{getStageLabel(stage)}</span>
      </p>

      <ol className="mt-6 grid grid-cols-5">
        {STAGES.map((s) => {
          const reached = stage !== 'failed' && getStageProgress(s) <= progress;
          const current = s === stage;
          return (
            <li
              key={s}
              aria-current={current ? 'step' : undefined}
              className={`border-t-2 pt-2.5 text-xs max-sm:tracking-tighter sm:text-sm ${
                reached ? 'border-metal' : 'border-rule'
              } ${current ? 'font-medium text-ink' : reached ? 'text-ink-muted' : 'text-ink-subtle'}`}
            >
              {getStageLabel(s)}
            </li>
          );
        })}
      </ol>

      {showDetails && stage === 'confirming' && (
        <div className="mt-8">
          <p className="mb-3 flex items-baseline justify-between gap-4">
            <span className="text-ink-muted">Block confirmations</span>
            <span className="numeral text-3xl">
              {confirmations}/{requiredConfirmations}
            </span>
          </p>
          <ChainConfirmation confirmations={confirmations} requiredConfirmations={requiredConfirmations} />
          {blockNumber && (
            <p className="mt-3 text-[0.9375rem] text-ink-muted">Included in block {blockNumber.toLocaleString()}</p>
          )}
        </div>
      )}

      {showDetails && stage === 'synced' && (
        <p className="notice mt-6 text-ok">
          <CheckIcon />
          <span>Transaction complete. The task is on the chain and in your list.</span>
        </p>
      )}

      {showDetails && stage === 'failed' && (
        <p className="notice mt-6 text-err">
          <AlertIcon />
          <span>Transaction failed. Nothing was written; try again.</span>
        </p>
      )}
    </div>
  );
};

export default ConfirmationProgress;
