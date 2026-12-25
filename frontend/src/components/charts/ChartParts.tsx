import React from 'react';

/** A round upper bound and the ticks up to it, so axis labels are clean numbers. */
// eslint-disable-next-line react-refresh/only-export-components
export const niceTicks = (max: number): number[] => {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => max / s <= 4) ?? Math.ceil(max / 4);
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
};

export const YAxis: React.FC<{ ticks: number[] }> = ({ ticks }) => {
  const top = ticks[ticks.length - 1];
  return (
    <div aria-hidden="true">
      {ticks.map((tick) => (
        <div
          key={tick}
          className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-rule-strong' : 'border-rule'}`}
          style={{ bottom: `${(tick / top) * 100}%` }}
        >
          <span className="absolute right-full mr-2 -translate-y-1/2 text-xs tabular-nums text-ink-subtle">{tick}</span>
        </div>
      ))}
    </div>
  );
};

interface ChartTooltipProps {
  /** Horizontal anchor, 0 to 100 percent of the plot. */
  x: number;
  heading: string;
  rows: { name: string; value: string; color: string }[];
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({ x, heading, rows }) => (
  <div
    className="house pointer-events-none absolute top-0 z-10 whitespace-nowrap border border-rule-strong px-3 py-2 text-sm"
    style={{
      background: 'var(--panel-solid)',
      left: `${x}%`,
      transform: x > 50 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)',
    }}
  >
    <p className="mb-1 text-ink-muted">{heading}</p>
    {rows.map(({ name, value, color }) => (
      <p key={name} className="flex items-center gap-2">
        <span className="h-0.5 w-3.5" style={{ background: color }} />
        <span className="font-semibold tabular-nums">{value}</span>
        <span className="text-ink-muted">{name}</span>
      </p>
    ))}
  </div>
);

interface DataTableProps {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}

export const DataTable: React.FC<DataTableProps> = ({ caption, columns, rows }) => (
  <details className="mt-5 text-[0.9375rem]">
    <summary className="link w-fit cursor-pointer">View as table</summary>
    <div className="mt-3 max-h-56 overflow-auto border border-rule" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-rule-strong">
            {columns.map((column, i) => (
              <th key={column} scope="col" className={`px-3 py-1.5 font-medium ${i ? 'text-right' : 'text-left'}`}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) => (
                <td key={columns[i]} className={`px-3 py-1.5 ${i ? 'text-right' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);
