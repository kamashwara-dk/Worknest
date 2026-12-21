import Link from 'next/link';
import { Avatar } from '@/components/ui/Avatar';
import { addDays, cn, dayKey, formatDay } from '@/lib/utils';

export interface WeekTask {
  id: string;
  title: string;
  dueDate: Date;
  urgent?: boolean;
  assignee?: { name: string; avatar?: string | null } | null;
  href?: string;
}

export interface WeekAbsence {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
}

interface Placed extends WeekAbsence {
  start: number;
  end: number;
  lane: number;
}

/** Clips absences to the visible week and packs them into as few rows as possible. */
export function placeAbsences(absences: WeekAbsence[], weekStart: Date): Placed[] {
  const lanes: number[] = [];
  const index = (date: Date) =>
    Math.round((new Date(dayKey(date)).getTime() - weekStart.getTime()) / 86_400_000);

  return [...absences]
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
    .flatMap((absence) => {
      const start = Math.max(0, index(absence.startDate));
      const end = Math.min(6, index(absence.endDate));
      if (start > 6 || end < 0 || end < start) return [];
      let lane = lanes.findIndex((lastDay) => lastDay < start);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = end;
      return [{ ...absence, start, end, lane }];
    });
}

function TaskLine({ task }: { task: WeekTask }) {
  const className = cn(
    'flex items-start gap-2 rounded-md px-2 py-1.5 text-[0.9375rem] leading-snug md:max-xl:flex-col md:max-xl:gap-1.5',
    task.urgent ? 'bg-red-wash' : 'bg-teal-wash'
  );
  const content = (
    <>
      <span className="max-w-full min-w-0 flex-1 break-words hyphens-auto">
        {task.urgent && <span className="font-semibold text-red">Urgent: </span>}
        {task.title}
      </span>
      {task.assignee && (
        <span title={task.assignee.name}>
          <Avatar name={task.assignee.name} src={task.assignee.avatar} size="xs" />
          <span className="sr-only">, {task.assignee.name}</span>
        </span>
      )}
    </>
  );
  return task.href ? (
    <Link href={task.href} className={cn(className, 'transition-shadow hover:shadow-lift')}>{content}</Link>
  ) : (
    <span className={className}>{content}</span>
  );
}

const MAX_TASKS = 4;

/**
 * The team's week: marigold bars run across the days someone is away, with the work due
 * each day underneath. Stacks into a day-by-day list on narrow screens.
 */
export function WeekStrip({
  weekStart, today, tasks, absences, moreHref, className,
}: {
  weekStart: Date;
  today: Date;
  tasks: WeekTask[];
  absences: WeekAbsence[];
  moreHref?: string;
  className?: string;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const placed = placeAbsences(absences, weekStart);
  const laneCount = placed.reduce((max, p) => Math.max(max, p.lane + 1), 0);
  const todayKey = dayKey(today);
  const tasksOn = (day: Date) => tasks.filter((t) => dayKey(t.dueDate) === dayKey(day));

  const more = (count: number) => {
    if (count <= 0) return null;
    const label = `${count} more`;
    return moreHref
      ? <Link href={moreHref} className="text-sm text-ink-soft underline">{label}</Link>
      : <span className="text-sm text-ink-soft">{label}</span>;
  };

  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-lift', className)}>
      {/* Wide: one grid, so absence bars line up with the days they cover. Weekends are narrower. */}
      <div
        className="hidden md:grid"
        style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr)) repeat(2, minmax(0, 0.62fr))' }}
      >
        {days.map((day, i) => {
          const isToday = dayKey(day) === todayKey;
          return (
            <div
              key={dayKey(day)}
              className={cn('border-line px-3 pt-3 pb-2', i > 0 && 'border-l', i > 4 && 'bg-page px-1.5 xl:px-3', isToday && 'bg-teal text-on-teal')}
              style={{ gridColumn: i + 1, gridRow: 1 }}
            >
              <p className={cn('flex items-baseline gap-1.5 max-xl:gap-1 max-xl:text-sm', isToday ? 'font-bold' : 'text-ink-soft')}>
                <span className={cn('font-display text-xl font-bold tabular-nums xl:text-2xl', !isToday && 'text-ink')}>{day.getUTCDate()}</span>
                {isToday ? 'Today' : formatDay(day, { weekday: 'short' })}
              </p>
            </div>
          );
        })}

        {/* Column rules continue behind the bars. */}
        {laneCount > 0 && days.map((day, i) => (
          <div
            key={`rule-${dayKey(day)}`}
            className={cn('border-line', i > 0 && 'border-l', i > 4 && 'bg-page')}
            style={{ gridColumn: i + 1, gridRow: `2 / span ${laneCount}` }}
          />
        ))}

        {placed.map((p) => (
          <div
            key={p.id}
            className={cn(
              'z-1 my-0.5 truncate bg-marigold-wash px-2.5 py-1 text-sm font-semibold text-on-marigold animate-extend',
              'border-y border-marigold',
              dayKey(p.startDate) >= dayKey(weekStart) && 'ml-1.5 rounded-l-md border-l',
              dayKey(p.endDate) <= dayKey(days[6]) && 'mr-1.5 rounded-r-md border-r'
            )}
            style={{ gridColumn: `${p.start + 1} / ${p.end + 2}`, gridRow: p.lane + 2 }}
          >
            {p.name} away
          </div>
        ))}

        {days.map((day, i) => {
          const due = tasksOn(day);
          return (
            <div
              key={`tasks-${dayKey(day)}`}
              className={cn('min-h-36 space-y-1.5 border-line px-1.5 pt-2 pb-3', i > 0 && 'border-l', i > 4 && 'bg-page')}
              style={{ gridColumn: i + 1, gridRow: laneCount + 2 }}
            >
              {due.slice(0, MAX_TASKS).map((task) => <TaskLine key={task.id} task={task} />)}
              {more(due.length - MAX_TASKS)}
            </div>
          );
        })}
      </div>

      {/* Narrow: a list of days. Quiet weekend days are left out. */}
      <ol className="divide-y divide-line md:hidden">
        {days.map((day, i) => {
          const due = tasksOn(day);
          const away = placed.filter((p) => p.start <= i && p.end >= i);
          const isToday = dayKey(day) === todayKey;
          if (i > 4 && !isToday && due.length === 0 && away.length === 0) return null;
          return (
            <li key={dayKey(day)} className={cn('flex gap-3 px-4 py-3', isToday && 'border-l-4 border-l-teal pl-3')}>
              <p className={cn('w-14 shrink-0 text-sm', isToday ? 'font-bold text-teal' : 'text-ink-soft')}>
                <span className="block font-display text-xl leading-tight font-bold text-ink tabular-nums">{day.getUTCDate()}</span>
                {isToday ? 'Today' : formatDay(day, { weekday: 'short' })}
              </p>
              <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                {away.length > 0 && (
                  <p className="rounded-md border border-marigold bg-marigold-wash px-2.5 py-1 text-sm font-semibold text-on-marigold">
                    {away.map((p) => p.name).join(', ')} away
                  </p>
                )}
                {due.slice(0, MAX_TASKS).map((task) => <TaskLine key={task.id} task={task} />)}
                {more(due.length - MAX_TASKS)}
                {due.length === 0 && away.length === 0 && <p className="text-ink-soft">Nothing due</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
