'use client';

import { Fragment, useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDay } from '@/lib/utils';

export interface TrendPoint { date: string; created: number; completed: number }

const SERIES = [
  { key: 'created', label: 'Created', color: 'var(--chart-2)' },
  { key: 'completed', label: 'Finished', color: 'var(--chart-1)' },
] as const;

const shortDay = (date: string) => formatDay(date, { day: 'numeric', month: 'short' });

export function TrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <figure>
      <ul className="mb-3 flex gap-5 text-[0.9375rem]">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-5 rounded-full" style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="date"
              tickFormatter={shortDay}
              minTickGap={40}
              tickLine={false}
              axisLine={{ stroke: 'var(--line-strong)' }}
              tick={{ fill: 'var(--ink-soft)', fontSize: 14 }}
            />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-soft)', fontSize: 14 }} />
            <Tooltip
              cursor={{ stroke: 'var(--line-strong)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-md border border-line bg-surface px-3 py-2 text-[0.9375rem] shadow-lg">
                    <p className="font-semibold">{shortDay(String(label))}</p>
                    {SERIES.map((s) => (
                      <p key={s.key} className="flex items-center gap-2">
                        <span className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
                        {payload.find((p) => p.dataKey === s.key)?.value} {s.label.toLowerCase()}
                      </p>
                    ))}
                  </div>
                ) : null}
            />
            {SERIES.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                stroke={s.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-[0.9375rem] text-ink-soft">Show as a table</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full max-w-md text-left tabular-nums">
            <thead className="text-sm text-ink-soft">
              <tr><th className="py-1 font-normal">Day</th><th className="py-1 font-normal">Created</th><th className="py-1 font-normal">Finished</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((d) => (
                <tr key={d.date}><th scope="row" className="py-1 font-normal">{shortDay(d.date)}</th><td>{d.created}</td><td>{d.completed}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** One measure across a few named groups. Every bar carries its number, so no axis is needed. */
export function BarList({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-3">
      {items.map((item) => (
        <Fragment key={item.label}>
          <dt>{item.label}</dt>
          <dd aria-hidden className="h-3">
            <div className="h-full rounded-r-sm bg-(--chart-1)" style={{ width: `${(item.value / max) * 100}%` }} />
          </dd>
          <dd className="text-right font-semibold tabular-nums">{item.value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

/** Counts updates by weekday (Monday first) and hour, in the viewer's own timezone. */
export function bucketActivity(times: (Date | string)[]): number[][] {
  const grid = DAYS.map(() => HOURS.map(() => 0));
  for (const time of times) {
    const date = new Date(time);
    grid[(date.getDay() + 6) % 7][date.getHours()] += 1;
  }
  return grid;
}

export function ActivityGrid({ times }: { times: (Date | string)[] }) {
  const grid = useMemo(() => bucketActivity(times), [times]);
  const max = Math.max(1, ...grid.flat());
  const shade = (n: number) => (n === 0 ? 'var(--sunken)' : `color-mix(in oklab, var(--chart-1) ${20 + 80 * (n / max)}%, var(--surface))`);

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[40rem] table-fixed border-separate border-spacing-0.5">
        <thead>
          <tr>
            <td className="w-11" />
            {HOURS.map((h) => (
              <th key={h} scope="col" className="text-left text-sm font-normal whitespace-nowrap text-ink-soft">
                {h % 6 === 0 ? hourLabel(h) : <span className="sr-only">{hourLabel(h)}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, d) => (
            <tr key={DAYS[d]}>
              <th scope="row" className="text-left text-sm font-normal text-ink-soft">{DAYS[d]}</th>
              {row.map((n, h) => (
                <td key={h} className="h-6 rounded-sm" style={{ background: shade(n) }} title={`${DAYS[d]} ${hourLabel(h)}: ${n} ${n === 1 ? 'update' : 'updates'}`}>
                  <span className="sr-only">{n}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
