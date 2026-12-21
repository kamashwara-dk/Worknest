'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { ActivityGrid, BarList, TrendChart, type TrendPoint } from '@/components/analytics/charts';
import { Button } from '@/components/ui/Button';
import { ErrorState, PageHeader, Panel, Skeleton } from '@/components/ui/Page';
import { Segmented } from '@/components/ui/Tabs';
import { trpc } from '@/lib/trpc/client';
import { isManagerRole, LEAVE_TYPE_LABEL, PRIORITY_LABEL } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { Priority } from '@/types';

type Range = '7' | '30' | '90';
const PRIORITY_ORDER: Priority[] = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

function downloadCsv(data: TrendPoint[]) {
  const rows = [['Date', 'Created', 'Finished'], ...data.map((d) => [d.date, d.created, d.completed])];
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `worknest-tasks-${data[data.length - 1].date}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AnalyticsPage() {
  const isManager = isManagerRole(useWorkspaceStore((s) => s.workspaceRole));
  const [range, setRange] = useState<Range>('30');
  const input = { days: Number(range) };

  const overview = trpc.analytics.overview.useQuery(input);
  const trend = trpc.analytics.taskTrend.useQuery(input);
  const activity = trpc.analytics.teamActivity.useQuery(input);
  const priorities = trpc.analytics.tasksByPriority.useQuery();
  const leaves = trpc.analytics.leavesByType.useQuery(undefined, { enabled: isManager });

  const o = overview.data;
  const hasTrend = trend.data?.some((d) => d.created || d.completed);

  return (
    <>
      <PageHeader
        title="Analytics"
        actions={
          <>
            <Segmented
              label="Period"
              value={range}
              onChange={setRange}
              options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]}
            />
            <Button variant="secondary" disabled={!trend.data} onClick={() => trend.data && downloadCsv(trend.data)}>
              <Download size={17} aria-hidden /> Download CSV
            </Button>
          </>
        }
      />

      {overview.isError ? (
        <ErrorState onRetry={() => void overview.refetch()} />
      ) : !o ? (
        <Skeleton className="h-8 max-w-xl" />
      ) : (
        <p className="max-w-[60ch] font-display text-xl leading-snug font-bold text-balance">
          {o.totalTasks === 0
            ? `No tasks were created in the last ${range} days.`
            : `${o.completedTasks} of the ${o.totalTasks} tasks created in the last ${range} days are done (${o.completionRate}%).`}{' '}
          {o.openTasks} {o.openTasks === 1 ? 'task is' : 'tasks are'} open right now
          {isManager && o.pendingLeaves > 0 && `, and ${o.pendingLeaves} leave ${o.pendingLeaves === 1 ? 'request is' : 'requests are'} waiting for a decision`}.
        </p>
      )}

      <Panel className="mt-8 p-5">
        <h2 className="mb-3 text-lg">Tasks created and finished</h2>
        {trend.isError ? (
          <ErrorState onRetry={() => void trend.refetch()} />
        ) : !trend.data ? (
          <Skeleton className="h-72" />
        ) : hasTrend ? (
          <TrendChart data={trend.data} />
        ) : (
          <p className="text-ink-soft">Nothing was created or finished in this period.</p>
        )}
      </Panel>

      <div className={isManager ? 'mt-5 grid gap-5 md:grid-cols-2' : 'mt-5'}>
        <Panel className="p-5">
          <h2 className="mb-4 text-lg">All tasks by priority</h2>
          {priorities.isError ? (
            <ErrorState onRetry={() => void priorities.refetch()} />
          ) : !priorities.data ? (
            <Skeleton className="h-32" />
          ) : (
            <BarList
              items={PRIORITY_ORDER.map((p) => ({
                label: PRIORITY_LABEL[p],
                value: priorities.data.find((d) => d.priority === p)?.count ?? 0,
              }))}
            />
          )}
        </Panel>
        {isManager && (
          <Panel className="p-5">
            <h2 className="mb-1 text-lg">Approved leave by type</h2>
            <p className="mb-4 text-[0.9375rem] text-ink-soft">Only managers can see this.</p>
            {leaves.isError ? (
              <ErrorState onRetry={() => void leaves.refetch()} />
            ) : !leaves.data ? (
              <Skeleton className="h-32" />
            ) : leaves.data.length === 0 ? (
              <p className="text-ink-soft">No leave has been approved yet.</p>
            ) : (
              <BarList
                items={[...leaves.data]
                  .sort((a, b) => b.count - a.count)
                  .map((d) => ({ label: LEAVE_TYPE_LABEL[d.type], value: d.count }))}
              />
            )}
          </Panel>
        )}
      </div>

      <Panel className="mt-5 p-5">
        <h2 className="mb-1 text-lg">When tasks get updated</h2>
        <p className="mb-4 text-[0.9375rem] text-ink-soft">Darker means more updates in that hour, in your timezone.</p>
        {activity.isError ? (
          <ErrorState onRetry={() => void activity.refetch()} />
        ) : !activity.data ? (
          <Skeleton className="h-48" />
        ) : (
          <ActivityGrid times={activity.data} />
        )}
      </Panel>
    </>
  );
}
