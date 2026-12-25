import React from 'react';

interface CardProps {
  title: string;
  note?: React.ReactNode;
  /** Marks figures that are illustrative rather than read from the chain. */
  sample?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** A titled panel. `sample` puts the disclosure on the figure itself. */
const Card: React.FC<CardProps> = ({ title, note, sample = false, className = '', children }) => (
  <section className={`panel flex min-w-0 flex-col p-5 sm:p-7 ${className}`}>
    <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div>
        <h3 className="text-2xl">{title}</h3>
        {note && <p className="mt-1 text-[0.9375rem] text-ink-muted">{note}</p>}
      </div>
      {sample && (
        <span className="border border-dashed border-rule-strong px-2.5 py-0.5 text-sm text-ink-muted">Sample data</span>
      )}
    </div>
    {children}
  </section>
);

export const LedgerRow: React.FC<{ name: React.ReactNode; children: React.ReactNode }> = ({ name, children }) => (
  <div className="flex items-baseline gap-3 py-2">
    <dt className="text-ink-muted">{name}</dt>
    <span className="leader" aria-hidden="true" />
    <dd className="text-right font-medium tabular-nums">{children}</dd>
  </div>
);

export default Card;
