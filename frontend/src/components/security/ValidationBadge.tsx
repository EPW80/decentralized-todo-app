import React from 'react';
import Card from '../ui/Card';
import { AlertIcon, CheckIcon, CloseIcon } from '../ui/Icons';

interface ValidationCheck {
  name: string;
  passed: boolean;
  description: string;
  severity: 'info' | 'warning' | 'critical';
}

interface ValidationBadgeProps {
  checks?: ValidationCheck[];
  variant?: 'compact' | 'default' | 'detailed';
}

const ValidationBadge: React.FC<ValidationBadgeProps> = ({ checks = [], variant = 'default' }) => {
  const defaultChecks: ValidationCheck[] = [
    {
      name: 'Contract Verified',
      passed: true,
      description: 'Smart contract source code is verified on blockchain explorer',
      severity: 'critical',
    },
    {
      name: 'No Reentrancy',
      passed: true,
      description: 'Contract follows checks-effects-interactions pattern',
      severity: 'critical',
    },
    {
      name: 'Access Control',
      passed: true,
      description: 'Proper role-based access control implemented',
      severity: 'warning',
    },
    {
      name: 'Gas Optimized',
      passed: true,
      description: 'Contract uses gas-efficient patterns',
      severity: 'info',
    },
  ];

  const validationChecks = checks.length > 0 ? checks : defaultChecks;
  const passedCount = validationChecks.filter(c => c.passed).length;
  const totalCount = validationChecks.length;
  const allPassed = passedCount === totalCount;
  const passRate = (passedCount / totalCount) * 100;

  const status = allPassed
    ? { label: 'All checks passed', tone: 'text-ok', Icon: CheckIcon }
    : passRate >= 75
      ? { label: 'Minor issues', tone: 'text-warn', Icon: AlertIcon }
      : { label: 'Action required', tone: 'text-err', Icon: CloseIcon };

  if (variant === 'compact') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium tabular-nums ${status.tone}`}
        title={`${passedCount}/${totalCount} validations passed`}
      >
        <status.Icon size={16} />
        {passedCount}/{totalCount}
      </span>
    );
  }

  if (variant === 'detailed') {
    return (
      <Card title="Contract checks" note="What to verify before you trust a contract" sample={checks.length === 0}>
        <p className={`flex items-center gap-2.5 font-medium ${status.tone}`}>
          <status.Icon />
          {status.label}, {passedCount} of {totalCount}
        </p>
        <ul className="mt-5 divide-y divide-rule border-t border-rule">
          {validationChecks.map((check) => (
            <li key={check.name} className="flex gap-3 py-3">
              {check.passed ? (
                <CheckIcon className="mt-1 flex-none text-ok" />
              ) : (
                <CloseIcon className={`mt-1 flex-none ${check.severity === 'critical' ? 'text-err' : 'text-warn'}`} />
              )}
              <div>
                <p className="font-medium">
                  {check.name}
                  {!check.passed && <span className="font-normal text-ink-muted"> (failed, {check.severity})</span>}
                </p>
                <p className="text-[0.9375rem] text-ink-muted">{check.description}</p>
              </div>
            </li>
          ))}
        </ul>
        {!allPassed && <p className="mt-4 text-warn">Review the failed checks before you continue.</p>}
      </Card>
    );
  }

  return (
    <div className="panel flex items-center gap-4 px-4 py-3">
      <status.Icon size={22} className={`flex-none ${status.tone}`} />
      <div>
        <p className="font-medium">{status.label}</p>
        <p className="text-sm text-ink-muted">
          {passedCount} of {totalCount} checks passed
        </p>
      </div>
    </div>
  );
};

export default ValidationBadge;
