import { Avatar } from '@/components/ui/Avatar';
import { addDays, cn, dayKey, formatDay } from '@/lib/utils';

export interface WorkloadTask { id: string; title: string; dueDate: Date | null; assigneeId: string | null }
export interface WorkloadData {
  people: { id: string; name: string; avatar: string | null }[];
  tasks: WorkloadTask[];
  absences: { userId: string; startDate: Date; endDate: Date }[];
}
export interface Cell { personId: string; day: Date }

/** Three or more in a day is a lot for one person. */
const shade = (count: number) =>
  count === 0 ? 'text-ink-soft' : count === 1 ? 'bg-teal/20' : count === 2 ? 'bg-teal/40' : 'bg-teal font-bold text-on-teal';

/** People down the side, days across the top. Darker means more due; marigold means away. */
export function WorkloadGrid({
  data, weekStart, today, onOpen,
}: { data: WorkloadData; weekStart: Date; today: Date; onOpen?: (cell: Cell) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="relative overflow-x-auto rounded-lg border border-line bg-surface text-ink shadow-card">
      <table className="w-full min-w-[44rem] table-fixed border-collapse">
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="sticky left-0 z-1 w-44 bg-surface px-4 py-3 text-left font-normal text-ink-soft sm:w-56">Person</th>
            {days.map((day, i) => (
              <th key={i} scope="col" className={cn('px-1 py-3 text-center font-normal', i > 4 && 'text-ink-soft')}>
                <span className={cn('inline-block rounded-md px-1.5 py-0.5 whitespace-nowrap max-lg:text-sm', dayKey(day) === dayKey(today) && 'bg-teal font-semibold text-on-teal')}>
                  {formatDay(day, { weekday: 'short' })} {day.getUTCDate()}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.people.map((person) => {
            const mine = data.tasks.filter((t) => t.assigneeId === person.id);
            const absences = data.absences.filter((a) => a.userId === person.id);
            return (
              <tr key={person.id}>
                <th scope="row" className="sticky left-0 z-1 bg-surface px-4 py-2.5 text-left">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={person.name} src={person.avatar} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{person.name}</span>
                      <span className="block text-sm font-normal text-ink-soft">{mine.length} due</span>
                    </span>
                  </span>
                </th>
                {days.map((day) => {
                  const due = mine.filter((t) => t.dueDate && dayKey(t.dueDate) === dayKey(day));
                  const away = absences.some((a) => dayKey(a.startDate) <= dayKey(day) && dayKey(a.endDate) >= dayKey(day));
                  const label = `${person.name}, ${formatDay(day, { weekday: 'long' })}: ${away ? 'away, ' : ''}${due.length} due`;
                  const content = away ? <>Away{due.length > 0 && <span className="block text-sm font-bold">{due.length} due</span>}</> : due.length || '–';
                  const className = cn(
                    'grid h-12 w-full place-items-center rounded-md text-[0.9375rem] leading-tight tabular-nums',
                    away ? 'bg-marigold-wash text-on-marigold' : shade(due.length),
                    away && due.length > 0 && 'ring-2 ring-marigold ring-inset'
                  );
                  return (
                    <td key={dayKey(day)} className="p-1 text-center">
                      {onOpen && due.length > 0 ? (
                        <button type="button" aria-label={label} className={cn(className, 'transition-shadow hover:shadow-lift')} onClick={() => onOpen({ personId: person.id, day })}>
                          <span aria-hidden>{content}</span>
                        </button>
                      ) : (
                        <span className={className}><span className="sr-only">{label}</span><span aria-hidden>{content}</span></span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
