import React from 'react';
import { getGasPriceLevel } from '../../types/transaction';
import { GAS_TONES } from './tones';
import Card from '../ui/Card';

interface GasPriceIndicatorProps {
  gasPriceGwei: number;
  variant?: 'default' | 'compact' | 'detailed';
  showLabel?: boolean;
}

const ADVICE = {
  low: 'Fees are low. A good time to transact.',
  medium: 'Fees are moderate. Fine if the task matters today.',
  high: 'Fees are high. Wait if the task is not urgent.',
  extreme: 'Fees are very high. Wait for them to settle.',
};

const BANDS = [
  { level: 'low', name: 'Low', range: 'under 20' },
  { level: 'medium', name: 'Medium', range: '20 to 50' },
  { level: 'high', name: 'High', range: '50 to 100' },
  { level: 'extreme', name: 'Extreme', range: 'over 100' },
] as const;

const GasPriceIndicator: React.FC<GasPriceIndicatorProps> = ({
  gasPriceGwei,
  variant = 'default',
  showLabel = true,
}) => {
  const { level, label } = getGasPriceLevel(gasPriceGwei);
  const tone = GAS_TONES[level];

  if (variant === 'compact') {
    return (
      <span
        className="inline-flex items-center gap-2.5 text-[0.9375rem]"
        title={`Gas Price: ${gasPriceGwei.toFixed(2)} Gwei (${label})`}
      >
        <span className="lamp ml-1" style={{ color: tone }} />
        {showLabel && <span>{gasPriceGwei.toFixed(0)} Gwei</span>}
      </span>
    );
  }

  if (variant === 'detailed') {
    return (
      <Card title="Gas price now" note="What the network charges per unit of work">
        <p className="flex items-baseline gap-3">
          <span className="numeral text-6xl">{gasPriceGwei.toFixed(1)}</span>
          <span className="text-ink-muted">Gwei</span>
        </p>
        <p className="mb-6 mt-4">{ADVICE[level]}</p>
        <ul className="mt-auto divide-y divide-rule border-t border-rule pt-1">
          {BANDS.map((band) => {
            const active = band.level === level;
            return (
              <li
                key={band.level}
                aria-current={active || undefined}
                className={`flex items-center gap-3 py-2 ${active ? 'font-medium text-ink' : 'text-ink-muted'}`}
              >
                <span className="lamp mx-1" style={{ color: GAS_TONES[band.level] }} />
                {band.name}
                {active && <span className="text-copper">(now)</span>}
                <span className="leader" />
                <span className="tabular-nums">{band.range}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    );
  }

  return (
    <div className="panel inline-flex items-center gap-4 px-4 py-3">
      <span className="lamp ml-1" style={{ color: tone }} />
      <div>
        <p className="text-sm text-ink-muted">Gas price</p>
        <p className="font-medium tabular-nums">
          {gasPriceGwei.toFixed(1)} Gwei, {label.toLowerCase()}
        </p>
      </div>
    </div>
  );
};

export default GasPriceIndicator;
