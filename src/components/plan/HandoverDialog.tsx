'use client';

import { useState } from 'react';
import { ArrowLeftRight, Shuffle } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Field';
import { ErrorState, SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { formatDay, formatDayRange } from '@/lib/utils';

export interface Away { userId: string; name: string; isMe: boolean; startDate: Date; endDate: Date }

/** Gives each task to whoever has the least on, counting the ones just given out. */
export function shareOut(taskIds: string[], people: { id: string; due: number; away: boolean }[]): Record<string, string> {
  const load = people.filter((p) => !p.away).map((p) => ({ id: p.id, due: p.due }));
  if (load.length === 0) return {};
  return Object.fromEntries(taskIds.map((taskId) => {
    const next = load.reduce((least, p) => (p.due < least.due ? p : least));
    next.due += 1;
    return [taskId, next.id];
  }));
}

function HandoverForm({ away, close }: { away: Away; close: () => void }) {
  const utils = trpc.useUtils();
  const clashes = trpc.plan.clashes.useQuery({ userId: away.userId, from: away.startDate, to: away.endDate });
  const [choice, setChoice] = useState<Record<string, string>>({});

  const handOver = trpc.plan.handOver.useMutation({
    onSuccess: ({ moved }) => {
      toast.success(moved === 1 ? 'Task handed over' : `${moved} tasks handed over`);
      void utils.plan.invalidate();
      void utils.tasks.invalidate();
      close();
    },
    onError: (e) => { toast.error(e.message); void utils.plan.invalidate(); },
  });

  if (clashes.isLoading) return <SkeletonList rows={3} />;
  if (clashes.isError) return <ErrorState onRetry={() => void clashes.refetch()} />;
  const { tasks, people } = clashes.data!;
  const moves = tasks.filter((t) => choice[t.id]).map((t) => ({ taskId: t.id, assigneeId: choice[t.id] }));
  const canShare = people.some((p) => !p.away);

  if (tasks.length === 0) return <p>Nothing is due on those days. There’s nothing to hand over.</p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); handOver.mutate({ moves }); }}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-ink-soft">People with the least due come first.</p>
        <Button size="sm" variant="secondary" disabled={!canShare} onClick={() => setChoice(shareOut(tasks.map((t) => t.id), people))}>
          <Shuffle size={15} aria-hidden /> Share out evenly
        </Button>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {tasks.map((task) => (
          <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="min-w-40 flex-1">
              <span className="block font-semibold break-words">{task.title}</span>
              <span className="text-[0.9375rem] text-ink-soft">
                Due {formatDay(task.dueDate!, { weekday: 'long', day: 'numeric', month: 'short' })}
              </span>
            </span>
            <Select
              aria-label={`Who takes “${task.title}”`}
              className="w-52"
              value={choice[task.id] ?? ''}
              onChange={(e) => setChoice((all) => ({ ...all, [task.id]: e.target.value }))}
            >
              <option value="">{away.isMe ? 'Keep it' : `Leave with ${away.name}`}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id} disabled={p.away}>{p.name} ({p.away ? 'away' : `${p.due} due`})</option>
              ))}
            </Select>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>Cancel</Button>
        <Button type="submit" loading={handOver.isPending} disabled={moves.length === 0}>
          Hand over{moves.length > 0 && ` ${moves.length} ${moves.length === 1 ? 'task' : 'tasks'}`}
        </Button>
      </div>
    </form>
  );
}

export function HandoverDialog({ away, open, onClose }: { away: Away; open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={away.isMe ? 'Hand over your tasks' : `Hand over ${away.name}’s tasks`}
      description={`Due while ${away.isMe ? 'you’re' : 'they’re'} away, ${formatDayRange(away.startDate, away.endDate)}.`}
      className="max-w-xl"
    >
      <HandoverForm away={away} close={onClose} />
    </Dialog>
  );
}

/** Says how much is due while someone is away, and opens the handover. Shows nothing when nothing clashes. */
export function ClashNote({ away, showPerson, className }: { away: Away; showPerson?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const { data } = trpc.plan.clashes.useQuery({ userId: away.userId, from: away.startDate, to: away.endDate });
  const count = data?.tasks.length ?? 0;
  if (count === 0 && !open) return null;
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-marigold bg-marigold-wash px-3 py-2 text-on-marigold">
        {showPerson && <Avatar name={away.name} />}
        <p className="min-w-40 flex-1">
          <span className="font-semibold">
            {count} {count === 1 ? 'task is' : 'tasks are'} due while {away.isMe ? 'you’re' : `${away.name} is`} away
          </span>
          {showPerson && <span className="block text-[0.9375rem]">{formatDayRange(away.startDate, away.endDate)}</span>}
        </p>
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><ArrowLeftRight size={15} aria-hidden /> Hand over</Button>
      </div>
      <HandoverDialog away={away} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
