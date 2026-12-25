import React, { useMemo, useState } from 'react';
import Card from '../ui/Card';
import { ChartTooltip, DataTable, YAxis, niceTicks } from './ChartParts';

interface ActivityDataPoint {
  date: string;
  count: number;
  type: 'created' | 'completed' | 'deleted';
}

interface ActivityChartProps {
  data: ActivityDataPoint[];
  days?: number;
  height?: number;
  /** The figures passed in are illustrative, not the user's own. */
  sample?: boolean;
}

// Stacked from the baseline up. The order and colours never depend on the data.
const SERIES = [
  { key: 'created', name: 'Created', color: 'var(--series-1)' },
  { key: 'completed', name: 'Completed', color: 'var(--series-2)' },
  { key: 'deleted', name: 'Deleted', color: 'var(--series-3)' },
] as const;

// Dates arrive as bare YYYY-MM-DD, which Date parses as UTC.
const formatDay = (date: string) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const ActivityChart: React.FC<ActivityChartProps> = ({ data, days = 7, height = 220, sample = false }) => {
  const [active, setActive] = useState<number | null>(null);

  const daily = useMemo(() => {
    const grouped = new Map<string, { created: number; completed: number; deleted: number }>();
    data.forEach((item) => {
      const day = grouped.get(item.date) || { created: 0, completed: 0, deleted: 0 };
      day[item.type] += item.count;
      grouped.set(item.date, day);
    });
    return Array.from(grouped, ([date, counts]) => ({
      date,
      ...counts,
      total: counts.created + counts.completed + counts.deleted,
    }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-days);
  }, [data, days]);

  if (daily.length === 0) {
    return (
      <Card title="Task activity" sample={sample}>
        <p className="text-ink-muted">Nothing recorded yet. Create a task and its day appears here.</p>
      </Card>
    );
  }

  const ticks = niceTicks(Math.max(...daily.map((d) => d.total), 1));
  const top = ticks[ticks.length - 1];
  const total = daily.reduce((sum, d) => sum + d.total, 0);
  const shown = active === null ? null : daily[active];

  return (
    <Card
      title="Task activity"
      note={`${formatDay(daily[0].date)} to ${formatDay(daily[daily.length - 1].date)}`}
      sample={sample}
    >
      <ul className="mb-5 flex flex-wrap gap-x-6 gap-y-1 text-[0.9375rem] text-ink-muted">
        {SERIES.map(({ key, name, color }) => (
          <li key={key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5" style={{ background: color }} />
            {name}
          </li>
        ))}
      </ul>

      <div className="pl-8">
        <div className="relative" style={{ height }} onPointerLeave={() => setActive(null)}>
          <YAxis ticks={ticks} />
          <div className="absolute inset-0 flex">
            {daily.map((day, i) => {
              const segments = SERIES.filter(({ key }) => day[key] > 0);
              return (
                <div
                  key={day.date}
                  tabIndex={0}
                  role="img"
                  aria-label={`${formatDay(day.date)}: ${SERIES.map(({ key, name }) => `${day[key]} ${name.toLowerCase()}`).join(', ')}`}
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="flex h-full flex-1 items-end justify-center"
                >
                  <div
                    className={`flex w-6 flex-col-reverse gap-0.5 transition-opacity ${
                      active === null || active === i ? '' : 'opacity-50'
                    }`}
                    style={{ height: `${(day.total / top) * 100}%` }}
                  >
                    {segments.map(({ key, color }, s) => (
                      <span
                        key={key}
                        className={s === segments.length - 1 ? 'rounded-t' : ''}
                        style={{ background: color, flex: `${day[key]} 1 0%` }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {shown && active !== null && (
            <ChartTooltip
              x={((active + 0.5) / daily.length) * 100}
              heading={formatDay(shown.date)}
              rows={SERIES.map(({ key, name, color }) => ({ name, color, value: String(shown[key]) }))}
            />
          )}
        </div>
        <div className="mt-2 flex text-xs text-ink-subtle" aria-hidden="true">
          {daily.map((day) => (
            <span key={day.date} className="flex-1 text-center">
              {formatDay(day.date)}
            </span>
          ))}
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-rule pt-5">
        {[
          { name: 'Total', value: total },
          { name: 'Busiest day', value: Math.max(...daily.map((d) => d.total)) },
          { name: 'Daily average', value: (total / daily.length).toFixed(1) },
        ].map(({ name, value }) => (
          <div key={name}>
            <dt className="text-[0.9375rem] text-ink-muted">{name}</dt>
            <dd className="numeral mt-1.5 text-3xl">{value}</dd>
          </div>
        ))}
      </dl>

      <DataTable
        caption="Task activity by day"
        columns={['Day', ...SERIES.map((s) => s.name)]}
        rows={daily.map((d) => [formatDay(d.date), d.created, d.completed, d.deleted])}
      />
    </Card>
  );
};

export default ActivityChart;
