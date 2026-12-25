import React from 'react';
import { CheckIcon } from '../ui/Icons';

interface ChainConfirmationProps {
  confirmations: number;
  requiredConfirmations: number;
  animated?: boolean;
}

/** One cell per block needed; each fills as its block lands. */
const ChainConfirmation: React.FC<ChainConfirmationProps> = ({
  confirmations,
  requiredConfirmations,
  animated = true,
}) => {
  const confirmed = Math.min(confirmations, requiredConfirmations);

  return (
    <div
      className="flex items-center gap-1"
      role="img"
      aria-label={`${confirmed} of ${requiredConfirmations} block confirmations`}
    >
      {Array.from({ length: requiredConfirmations }, (_, index) => (
        <span
          key={index}
          className={`h-4 min-w-1.5 flex-1 border ${index < confirmed ? 'border-transparent' : 'border-rule-strong'} ${
            index === confirmed && animated ? 'animate-pulse bg-rule-strong' : ''
          }`}
          style={index < confirmed ? { background: 'var(--metal)' } : undefined}
        />
      ))}
      {confirmed === requiredConfirmations && <CheckIcon className="ml-2 flex-none text-ok" />}
    </div>
  );
};

export default ChainConfirmation;
