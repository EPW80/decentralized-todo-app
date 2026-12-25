import React from 'react';
import Card, { LedgerRow } from '../ui/Card';

interface TrustScoreProps {
  address?: string;
  transactionCount?: number;
  confirmations?: number;
  requiredConfirmations?: number;
  variant?: 'compact' | 'default' | 'detailed';
  /** The figures passed in are illustrative, not read from the chain. */
  sample?: boolean;
}

interface TrustMetrics {
  score: number;
  level: 'unknown' | 'low' | 'medium' | 'high' | 'verified';
  color: string;
  label: string;
  description: string;
}

const calculateTrustScore = (
  transactionCount: number = 0,
  confirmations: number = 0,
  requiredConfirmations: number = 1
): TrustMetrics => {
  let score = 0;

  // Transaction history (max 40 points)
  if (transactionCount > 100) score += 40;
  else if (transactionCount > 50) score += 30;
  else if (transactionCount > 10) score += 20;
  else if (transactionCount > 0) score += 10;

  // Confirmation status (max 40 points)
  const confirmationRatio = Math.min(confirmations / requiredConfirmations, 1);
  score += confirmationRatio * 40;

  // Address validation (max 20 points)
  score += 20; // Assumes valid address

  // Determine level
  if (score >= 80) {
    return {
      score,
      level: 'verified',
      color: 'var(--ok)',
      label: 'Verified',
      description: 'High trust score with strong transaction history',
    };
  } else if (score >= 60) {
    return {
      score,
      level: 'high',
      color: 'var(--ok)',
      label: 'High Trust',
      description: 'Good transaction history and confirmations',
    };
  } else if (score >= 40) {
    return {
      score,
      level: 'medium',
      color: 'var(--warn)',
      label: 'Medium Trust',
      description: 'Moderate transaction history',
    };
  } else if (score >= 20) {
    return {
      score,
      level: 'low',
      color: 'var(--err)',
      label: 'Low Trust',
      description: 'Limited transaction history',
    };
  } else {
    return {
      score,
      level: 'unknown',
      color: 'var(--ink-subtle)',
      label: 'Unknown',
      description: 'No transaction history available',
    };
  }
};

const TrustScore: React.FC<TrustScoreProps> = ({
  address,
  transactionCount = 0,
  confirmations = 0,
  requiredConfirmations = 1,
  variant = 'default',
  sample = false,
}) => {
  const trust = calculateTrustScore(transactionCount, confirmations, requiredConfirmations);

  const score = Math.round(trust.score);

  if (variant === 'compact') {
    return (
      <span className="inline-flex items-center gap-2.5 text-[0.9375rem]" title={trust.description}>
        <span className="lamp ml-1" style={{ color: trust.color }} />
        {trust.label}
      </span>
    );
  }

  if (variant === 'detailed') {
    return (
      <Card title="Trust score" note="How established an address looks" sample={sample}>
        <p className="flex items-baseline gap-3">
          <span className="numeral text-6xl">{score}</span>
          <span className="text-ink-muted">out of 100</span>
        </p>
        <div className="meter mt-5" aria-hidden="true">
          <span style={{ width: `${score}%` }} />
        </div>
        <p className="mb-6 mt-4 flex items-start gap-3">
          <span className="lamp ml-1 mt-[0.6em]" style={{ color: trust.color }} />
          <span>
            <span className="font-medium">{trust.label}.</span> {trust.description}.
          </span>
        </p>
        <dl className="mt-auto border-t border-rule pt-3">
          <LedgerRow name="Transactions">{transactionCount}</LedgerRow>
          <LedgerRow name="Confirmations">
            {confirmations}/{requiredConfirmations}
          </LedgerRow>
          {address && (
            <LedgerRow name="Address">
              <span className="font-mono text-sm font-normal">
                {address.slice(0, 6)}...{address.slice(-4)}
              </span>
            </LedgerRow>
          )}
        </dl>
      </Card>
    );
  }

  return (
    <div className="panel flex items-center gap-4 px-4 py-3">
      <span className="numeral text-3xl">{score}</span>
      <div>
        <p className="flex items-center gap-2.5 font-medium">
          <span className="lamp ml-1" style={{ color: trust.color }} />
          {trust.label}
        </p>
        <p className="text-sm text-ink-muted">{trust.description}</p>
      </div>
    </div>
  );
};

export default TrustScore;
