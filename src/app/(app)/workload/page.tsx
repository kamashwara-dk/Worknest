'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { HandoverDialog, type Away } from '@/components/plan/HandoverDialog';
import { WorkloadGrid, type Cell } from '@/components/plan/WorkloadGrid';
import { Button, IconButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Field';
import { ErrorState, PageHeader, Panel, Skeleton } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { addDays, dayKey, formatDay, formatDayRange, startOfWeek, todayAsDay } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

const Key = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1.5"><span aria-hidden className={`size-4 rounded-sm ${className}`} />{children}</span>
);

export default function WorkloadPage() {
  const utils = trpc.useUtils();
  const base = `/w/${useWorkspaceStore((s) => s.workspaceSlug)}`;
  const today = useMemo(() => todayAsDay(), []);
  const [offset, setOffset] = useState(0);
  const weekStart = useMemo(() => addDays(startOfWeek(today), offset * 7), [today, offset]);
  const range = useMemo(() => ({ from: weekStart, to: addDays(weekStart, 6) }), [weekStart]);
  const load = trpc.plan.workload.useQuery(range);
  const { data: me } = trpc.users.me.useQuery();
  const [cell, setCell] = useState<Cell | null>(null);
  const [handing, setHanding] = useState<Away | null>(null);

  const assign = trpc.plan.handOver.useMutation({
    onSuccess: () => { toast.success('Task given to someone else'); void utils.plan.invalidate(); void utils.tasks.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const data = load.data;
  const person = data?.people.find((p) => p.id === cell?.personId);
  const inCell = data && cell
    ? data.tasks.filter((t) => t.assigneeId === cell.personId && dayKey(t.dueDate!) === dayKey(cell.day)) : [];
  const nobody = data?.tasks.filter((t) => !t.assigneeId) ?? [];
  const clashing = data?.absences.filter((a) => data.tasks.some((t) =>
    t.assigneeId === a.userId && dayKey(t.dueDate!) >= dayKey(a.startDate) && dayKey(t.dueDate!) <= dayKey(a.endDate))) ?? [];

  const assignee = (task: { id: string; title: string; assigneeId: string | null }) => (
    <Select
      aria-label={`Give “${task.title}” to`}
      className="w-48"
      value={task.assigneeId ?? ''}
      disabled={assign.isPending}
      onChange={(e) => assign.mutate({ moves: [{ taskId: task.id, assigneeId: e.target.value }] })}
    >
      {!task.assigneeId && <option value="" disabled>Choose someone</option>}
      {data!.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </Select>
  );

  return (
    <>
      <PageHeader
        title="Workload"
        description={`Who has room and who is stretched, ${formatDayRange(weekStart, range.to)}`}
        actions={
          <>
            {offset !== 0 && <Button variant="quiet" onClick={() => setOffset(0)}>Back to this week</Button>}
            <IconButton label="Previous week" variant="secondary" onClick={() => setOffset((o) => o - 1)}><ChevronLeft size={18} /></IconButton>
            <IconButton label="Next week" variant="secondary" onClick={() => setOffset((o) => o + 1)}><ChevronRight size={18} /></IconButton>
          </>
        }
      />

      {load.isLoading ? <Skeleton className="h-72" /> : load.isError ? <ErrorState onRetry={() => void load.refetch()} /> : (
        <>
          {clashing.map((a) => {
            const who = data!.people.find((p) => p.id === a.userId);
            if (!who) return null;
            const isMe = who.id === me?.id;
            return (
              <div key={`${a.userId}-${dayKey(a.startDate)}`} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-marigold bg-marigold-wash px-4 py-3 text-on-marigold">
                <p><span className="font-semibold">{isMe ? 'You have' : `${who.name} has`}</span> work due while away, {formatDayRange(a.startDate, a.endDate)}.</p>
                <Button size="sm" variant="secondary" onClick={() => setHanding({ userId: who.id, name: who.name, isMe, startDate: a.startDate, endDate: a.endDate })}>
                  Hand over
                </Button>
              </div>
            );
          })}

          <WorkloadGrid data={data!} weekStart={weekStart} today={today} onOpen={setCell} />
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
            <Key className="bg-teal/20">1 due</Key><Key className="bg-teal/40">2 due</Key><Key className="bg-teal">3 or more</Key>
            <Key className="border border-marigold bg-marigold-wash">Away</Key>
          </p>

          {nobody.length > 0 && (
            <Panel aria-labelledby="nobody" className="mt-8 px-5 py-4">
              <h2 id="nobody" className="text-xl">Nobody has these yet</h2>
              <ul className="mt-2 divide-y divide-line">
                {nobody.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <Link href={`${base}/tasks?task=${task.id}`} className="min-w-40 flex-1 font-semibold break-words hover:underline">{task.title}</Link>
                    <span className="text-ink-soft">{formatDay(task.dueDate!, { weekday: 'long' })}</span>
                    {assignee(task)}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}

      <Dialog
        open={!!cell && !!person}
        onOpenChange={(open) => !open && setCell(null)}
        title={person?.name ?? ''}
        description={cell ? `Due ${formatDay(cell.day, { weekday: 'long', day: 'numeric', month: 'long' })}` : undefined}
      >
        {inCell.length === 0 ? <p className="text-ink-soft">Nothing is due that day now.</p> : (
          <ul className="divide-y divide-line border-y border-line">
            {inCell.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <Link href={`${base}/tasks?task=${task.id}`} className="min-w-40 flex-1 font-semibold break-words hover:underline">{task.title}</Link>
                {assignee(task)}
              </li>
            ))}
          </ul>
        )}
      </Dialog>
      {handing && <HandoverDialog away={handing} open onClose={() => setHanding(null)} />}
    </>
  );
}
