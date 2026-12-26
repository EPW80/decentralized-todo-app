import React, { useMemo, useState } from 'react';
import { useHistoricalGasPrice } from '../../hooks/useGasPrice';
import LoadingSpinner from '../LoadingSpinner';
import Card from '../ui/Card';
import { ChartTooltip, DataTable, YAxis, niceTicks } from './ChartParts';

interface GasTrendChartProps {
  blocks?: number;
  height?: number;
}

const GasTrendChart: React.FC<GasTrendChartProps> = ({ blocks = 24, height = 220 }) => {
  const { history, loading } = useHistoricalGasPrice(blocks);
  const [active, setActive] = useState<number | null>(null);

  const chart = useMemo(() => {
    if (history.length < 2) return null;

    const prices = history.map((h) => h.price);
    const ticks = niceTicks(Math.max(...prices));
    const top = ticks[ticks.length - 1];
    const points = history.map((h, i) => ({
      ...h,
      x: (i / (history.length - 1)) * 100,
      y: 100 - (h.price / top) * 100,
    }));
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('');

    return {
      ticks,
      points,
      line,
      area: `${line}L100 100L0 100Z`,
      low: Math.min(...prices),
      high: Math.max(...prices),
      average: prices.reduce((a, b) => a + b, 0) / prices.length,
    };
  }, [history]);

  const title = 'Gas price trend';
  const note = `Last ${blocks} blocks, in Gwei`;

  if (loading || !chart) {
    return (
      <Card title={title} note={note}>
        <div className="flex items-center justify-center" style={{ height }}>
          {loading ? <LoadingSpinner size="md" message="Loading gas prices..." /> : 'No gas prices to show yet.'}
        </div>
      </Card>
    );
  }

  const { points } = chart;
  const last = points.length - 1;
  const shown = active === null ? null : points[active];
  const marked = shown ?? points[last];

  const handlePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - box.left) / box.width;
    setActive(Math.max(0, Math.min(last, Math.round(ratio * last))));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setActive((i) => Math.max(0, Math.min(last, (i ?? last) + step)));
  };

  return (
    <Card title={title} note={note}>
      <div className="pl-8 pt-2">
        <div
          className="relative"
          style={{ height }}
          tabIndex={0}
          role="group"
          aria-label={`Line chart of gas price over ${blocks} blocks. Use the left and right arrow keys to read each block.`}
          onPointerMove={handlePointer}
          onPointerLeave={() => setActive(null)}
          onKeyDown={handleKeyDown}
          onFocus={() => setActive((i) => i ?? last)}
          onBlur={() => setActive(null)}
        >
          <YAxis ticks={chart.ticks} />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <path d={chart.area} fill="var(--series-1)" fillOpacity=".1" />
            <path
              d={chart.line}
              fill="none"
              stroke="var(--series-1)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {shown && <span className="absolute inset-y-0 w-px bg-rule-strong" style={{ left: `${shown.x}%` }} />}
          <span
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${marked.x}%`,
              top: `${marked.y}%`,
              background: 'var(--series-1)',
              boxShadow: '0 0 0 2px var(--panel-solid)',
            }}
          />
          <div aria-live="polite">
            {shown && (
              <ChartTooltip
                x={shown.x}
                heading={`Block ${shown.blockNumber}`}
                rows={[{ name: 'Gwei', value: shown.price.toFixed(1), color: 'var(--series-1)' }]}
              />
            )}
          </div>
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink-subtle" aria-hidden="true">
          {Array.from(new Set([0, Math.round(last / 2), last])).map((i) => (
            <span key={i}>{points[i].blockNumber}</span>
          ))}
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-rule pt-5">
        {[
          { name: 'Average', value: chart.average },
          { name: 'Low', value: chart.low },
          { name: 'High', value: chart.high },
        ].map(({ name, value }) => (
          <div key={name}>
            <dt className="text-[0.9375rem] text-ink-muted">{name}</dt>
            <dd className="numeral mt-1.5 text-3xl">{value.toFixed(1)}</dd>
          </div>
        ))}
      </dl>

      <DataTable
        caption="Gas price by block"
        columns={['Block', 'Gwei']}
        rows={points.map((p) => [
          String(p.blockNumber),
          p.price.toFixed(1),
        ])}
      />
    </Card>
  );
};

export default GasTrendChart;
