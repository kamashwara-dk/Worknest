'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pin, Plus } from 'lucide-react';
import { LeaveDecision } from '@/components/leave/LeaveDecision';
import { Avatar } from '@/components/ui/Avatar';
import { PriorityBadge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageHeader, Skeleton, SkeletonList } from '@/components/ui/Page';
import { WeekStrip } from '@/components/week/WeekStrip';
import { trpc } from '@/lib/trpc/client';
import {
  addDays, cn, describeDue, formatDayRange, formatRelativeTime, isManagerRole,
  LEAVE_TYPE_LABEL, startOfWeek, todayAsDay,
} from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

export default function DashboardPage() {
  const { workspaceSlug, workspaceRole } = useWorkspaceStore();
  const base = `/w/${workspaceSlug}`;
  const isManager = isManagerRole(workspaceRole);

  const today = useMemo(() => todayAsDay(), []);
  const [offset, setOffset] = useState(0);
  const weekStart = useMemo(() => addDays(startOfWeek(today), offset * 7), [today, offset]);
  const range = useMemo(() => ({ from: weekStart, to: addDays(weekStart, 6) }), [weekStart]);

  const due = trpc.tasks.due.useQuery(range);
  const away = trpc.leaves.calendar.useQuery(range);
  const mine = trpc.tasks.mine.useQuery();
  const approvals = trpc.leaves.list.useQuery({ all: true, status: 'PENDING' }, { enabled: isManager });
  const announcements = trpc.announcements.list.useQuery({ limit: 4 });

  const weekLoading = due.isLoading || away.isLoading;
  const weekFailed = due.isError || away.isError;
  const needsLoading = mine.isLoading || (isManager && approvals.isLoading);
  const pending = approvals.data ?? [];
  const tasks = mine.data ?? [];

  const title = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : 'Week';

  return (
    <>
      <PageHeader
        title={title}
        description={formatDayRange(weekStart, range.to)}
        actions={
          <>
            {offset !== 0 && <Button variant="quiet" onClick={() => setOffset(0)}>Back to this week</Button>}
            <IconButton label="Previous week" variant="secondary" onClick={() => setOffset((o) => o - 1)}><ChevronLeft size={18} /></IconButton>
            <IconButton label="Next week" variant="secondary" onClick={() => setOffset((o) => o + 1)}><ChevronRight size={18} /></IconButton>
            <Button asChild><Link href={`${base}/tasks?new=1`}><Plus size={18} aria-hidden /> New task</Link></Button>
          </>
        }
      />

      {weekFailed ? (
        <ErrorState onRetry={() => { void due.refetch(); void away.refetch(); }} />
      ) : weekLoading ? (
        <Skeleton className="h-60" />
      ) : (
        <WeekStrip
          weekStart={weekStart}
          today={today}
          moreHref={`${base}/tasks`}
          tasks={(due.data ?? []).map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate!,
            urgent: t.priority === 'URGENT',
            href: `${base}/tasks?task=${t.id}`,
          }))}
          absences={(away.data ?? []).map((l) => ({
            id: l.id, name: l.user.name, startDate: l.startDate, endDate: l.endDate,
          }))}
        />
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="needs-you">
          <h2 id="needs-you" className="mb-2 text-xl">Needs you</h2>
          {needsLoading ? (
            <SkeletonList rows={3} />
          ) : mine.isError || approvals.isError ? (
            <ErrorState onRetry={() => { void mine.refetch(); if (isManager) void approvals.refetch(); }} />
          ) : pending.length + tasks.length === 0 ? (
            <EmptyState title="Nothing is waiting on you">
              Tasks assigned to you{isManager ? ' and leave requests to review' : ''} will appear here.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {pending.map((leave) => (
                <li key={leave.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                  <Avatar name={leave.user.name} src={leave.user.avatar} />
                  <p className="min-w-40 flex-1">
                    <span className="font-semibold">{leave.user.name}</span> asked for {LEAVE_TYPE_LABEL[leave.type].toLowerCase()} leave
                    <span className="block text-[0.9375rem] text-ink-soft">{formatDayRange(leave.startDate, leave.endDate)}</span>
                  </p>
                  <LeaveDecision id={leave.id} name={leave.user.name} />
                </li>
              ))}
              {tasks.map((task) => {
                const dueText = task.dueDate ? describeDue(task.dueDate, today) : null;
                return (
                  <li key={task.id}>
                    <Link href={`${base}/tasks?task=${task.id}`} className="flex items-center gap-3 py-3 hover:underline">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{task.title}</span>
                        <span className={cn('block text-[0.9375rem]', dueText?.overdue ? 'text-red' : 'text-ink-soft')}>
                          {dueText?.label ?? 'No due date'}
                        </span>
                      </span>
                      <PriorityBadge priority={task.priority} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="announcements">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 id="announcements" className="text-xl">Announcements</h2>
            <Link href={`${base}/announcements`} className="text-[0.9375rem] text-teal underline">See all</Link>
          </div>
          {announcements.isLoading ? (
            <SkeletonList rows={2} />
          ) : announcements.isError ? (
            <ErrorState onRetry={() => void announcements.refetch()} />
          ) : announcements.data!.length === 0 ? (
            <p className="border-t border-line pt-3 text-ink-soft">No announcements yet.</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {announcements.data!.map((item) => (
                <li key={item.id} className="py-3">
                  <p className="flex items-start gap-1.5 font-semibold">
                    {item.pinned && <Pin size={15} aria-label="Pinned" className="mt-1 shrink-0 text-teal" />}
                    <span className="min-w-0 break-words">{item.title}</span>
                  </p>
                  <p className="line-clamp-2 text-[0.9375rem] break-words">{item.body}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    {item.author ? `${item.author.name}, ` : ''}{formatRelativeTime(item.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
