'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { addDays, cn, dayKey, formatDay, formatDayRange, startOfWeek, todayAsDay } from '@/lib/utils';

/** The weeks needed to show a whole month, Monday first. */
export function monthGrid(month: Date): Date[] {
  const last = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0));
  const start = startOfWeek(month);
  const end = addDays(startOfWeek(last), 6);
  const count = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

export function LeaveCalendar() {
  const today = useMemo(() => todayAsDay(), []);
  const [month, setMonth] = useState(() => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)));
  const days = useMemo(() => monthGrid(month), [month]);
  const range = useMemo(() => ({ from: days[0], to: days[days.length - 1] }), [days]);
  const { data, isError, isFetching, refetch } = trpc.leaves.calendar.useQuery(range, {
    placeholderData: (previous) => previous,
  });

  const shift = (by: number) => setMonth((m) => new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + by, 1)));
  const awayOn = (day: Date) =>
    (data ?? []).filter((l) => dayKey(l.startDate) <= dayKey(day) && dayKey(l.endDate) >= dayKey(day));

  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  const monthStart = dayKey(month);
  const monthEnd = dayKey(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)));
  const inMonth = (data ?? []).filter((l) => dayKey(l.startDate) <= monthEnd && dayKey(l.endDate) >= monthStart);

  return (
    <div aria-busy={isFetching}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="mr-auto text-xl" aria-live="polite">{formatDay(month, { month: 'long', year: 'numeric' })}</h2>
        <IconButton label="Previous month" variant="secondary" onClick={() => shift(-1)}><ChevronLeft size={18} /></IconButton>
        <IconButton label="Next month" variant="secondary" onClick={() => shift(1)}><ChevronRight size={18} /></IconButton>
      </div>

      <table className="hidden w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-lg border border-line bg-surface sm:table">
        <thead>
          <tr>
            {days.slice(0, 7).map((d) => (
              <th key={dayKey(d)} scope="col" className="border-b border-line px-2 py-2 text-left text-sm font-normal text-ink-soft">
                {formatDay(d, { weekday: 'short' })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: days.length / 7 }, (_, week) => (
            <tr key={week}>
              {days.slice(week * 7, week * 7 + 7).map((day, i) => {
                const away = awayOn(day);
                const outside = day.getUTCMonth() !== month.getUTCMonth();
                const isToday = dayKey(day) === dayKey(today);
                return (
                  <td
                    key={dayKey(day)}
                    className={cn('h-24 border-line p-1.5 align-top', i > 0 && 'border-l', week > 0 && 'border-t', (i > 4 || outside) && 'bg-page')}
                  >
                    <span
                      className={cn(
                        'mb-1 inline-grid size-6 place-items-center rounded-full text-sm tabular-nums',
                        outside && 'text-ink-soft',
                        isToday && 'bg-teal font-bold text-on-teal'
                      )}
                    >
                      <span className="sr-only">{formatDay(day)}</span>
                      <span aria-hidden>{day.getUTCDate()}</span>
                    </span>
                    {away.slice(0, 2).map((l) => (
                      <span
                        key={l.id}
                        title={`${l.user.name}, ${formatDayRange(l.startDate, l.endDate)}`}
                        className="mb-0.5 block truncate rounded-sm bg-marigold-wash px-1.5 text-sm font-semibold text-on-marigold"
                      >
                        {l.user.name}
                      </span>
                    ))}
                    {away.length > 2 && (
                      <span className="block px-1.5 text-sm text-ink-soft" title={away.slice(2).map((l) => l.user.name).join(', ')}>
                        {away.length - 2} more
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {/* A month grid is unreadable on a phone, so list the absences instead. */}
      <ul className="space-y-2 sm:hidden">
        {inMonth.map((l) => (
          <li key={l.id} className="rounded-md border border-marigold bg-marigold-wash px-3 py-2 text-on-marigold">
            <span className="block font-semibold">{l.user.name}</span>
            {formatDayRange(l.startDate, l.endDate)}
          </li>
        ))}
      </ul>
      {data && inMonth.length === 0 && <p className="mt-3 text-ink-soft">Nobody is away this month.</p>}
    </div>
  );
}
