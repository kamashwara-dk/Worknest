'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Board } from '@/components/tasks/Board';
import { QuickAdd } from '@/components/tasks/QuickAdd';
import { TaskDialog } from '@/components/tasks/TaskDialog';
import { Avatar } from '@/components/ui/Avatar';
import { PriorityBadge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SearchInput, Select } from '@/components/ui/Field';
import { EmptyState, ErrorState, PageHeader, Panel, SkeletonList } from '@/components/ui/Page';
import { Segmented } from '@/components/ui/Tabs';
import { trpc } from '@/lib/trpc/client';
import { formatDay, PRIORITY_LABEL } from '@/lib/utils';
import type { Priority, Task, TaskStatus } from '@/types';

export default function TasksPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const utils = trpc.useUtils();

  const [view, setView] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [assigneeId, setAssigneeId] = useState('');
  const [newStatus, setNewStatus] = useState<TaskStatus>('TODO');
  const deferredSearch = useDeferredValue(search.trim());

  const input = useMemo(
    () => ({
      search: deferredSearch || undefined,
      priority: priority || undefined,
      assigneeId: assigneeId || undefined,
      limit: 200,
    }),
    [deferredSearch, priority, assigneeId]
  );
  const list = trpc.tasks.list.useQuery(input, { placeholderData: (previous) => previous });
  const { data: members } = trpc.users.list.useQuery();
  const { data: me } = trpc.users.me.useQuery();
  const tasks = list.data?.tasks ?? [];
  const filtered = !!(deferredSearch || priority || assigneeId);

  // The open task lives in the URL, so notifications and search can link straight to it.
  const taskId = params.get('task');
  const creating = params.get('new') === '1';
  const inList = tasks.find((t) => t.id === taskId);
  const single = trpc.tasks.byId.useQuery({ id: taskId! }, { enabled: !!taskId && !!list.data && !inList });
  const openTask = inList ?? single.data ?? null;

  const openDialog = (query: string) => router.push(`${pathname}?${query}`, { scroll: false });
  const closeDialog = () => router.replace(pathname, { scroll: false });
  const create = (status: TaskStatus) => { setNewStatus(status); openDialog('new=1'); };

  const move = trpc.tasks.updateStatus.useMutation({
    onMutate: async ({ id, status }) => {
      await utils.tasks.list.cancel();
      const previous = utils.tasks.list.getData(input);
      utils.tasks.list.setData(input, (data) =>
        data && { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, status } : t)) });
      return { previous };
    },
    onError: (e, _vars, context) => {
      utils.tasks.list.setData(input, context?.previous);
      toast.error(`The task was not moved. ${e.message}`);
    },
    onSettled: () => {
      void utils.tasks.invalidate();
      void utils.plan.invalidate();
      void utils.analytics.invalidate();
    },
  });

  const total = list.data?.total ?? 0;

  return (
    <>
      <PageHeader
        title="Tasks"
        description={list.data ? `${total} ${total === 1 ? 'task' : 'tasks'}${filtered ? ' match' : ''}` : undefined}
        actions={
          <>
            <Segmented
              label="View"
              value={view}
              onChange={setView}
              options={[{ value: 'board', label: 'Board' }, { value: 'list', label: 'List' }]}
            />
            <Button onClick={() => create('TODO')}><Plus size={18} aria-hidden /> New task</Button>
          </>
        }
      />

      <QuickAdd className="mb-3" />

      <div className="mb-5 flex flex-wrap gap-2">
        <SearchInput label="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-52 flex-1 sm:max-w-72" />
        <Select aria-label="Assigned to" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="w-40">
          <option value="">Everyone</option>
          {me && <option value={me.id}>Assigned to me</option>}
          {members?.filter((m) => m.id !== me?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </Select>
        <Select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority | '')} className="w-36">
          <option value="">Any priority</option>
          {Object.entries(PRIORITY_LABEL).reverse().map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </div>

      {list.isLoading ? (
        <SkeletonList />
      ) : list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : tasks.length === 0 && filtered ? (
        <EmptyState
          title="No tasks match"
          action={<Button variant="secondary" onClick={() => { setSearch(''); setPriority(''); setAssigneeId(''); }}>Clear filters</Button>}
        >
          Try a shorter search or fewer filters.
        </EmptyState>
      ) : view === 'board' ? (
        <Board
          tasks={tasks}
          onOpen={(task) => openDialog(`task=${task.id}`)}
          onMove={(task, status) => move.mutate({ id: task.id, status })}
          onAdd={create}
        />
      ) : tasks.length === 0 ? (
        <EmptyState title="No tasks yet" action={<Button onClick={() => create('TODO')}>New task</Button>}>
          Add the first thing your team needs to get done.
        </EmptyState>
      ) : (
        <TaskTable tasks={tasks} onOpen={(task) => openDialog(`task=${task.id}`)} />
      )}

      {total > tasks.length && tasks.length > 0 && (
        <p className="mt-4 text-ink-soft">Showing the first {tasks.length} of {total}. Search or filter to find the rest.</p>
      )}

      <TaskDialog open={creating || !!openTask} task={creating ? null : openTask} initialStatus={newStatus} onClose={closeDialog} />
      {taskId && single.isError && (
        <p role="alert" className="mt-4 text-red">That task no longer exists.</p>
      )}
    </>
  );
}

function TaskTable({ tasks, onOpen }: { tasks: Task[]; onOpen: (task: Task) => void }) {
  return (
    <Panel className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line text-sm text-ink-soft">
          <tr>
            <th className="px-4 py-2.5 font-normal">Task</th>
            <th className="hidden px-4 py-2.5 font-normal sm:table-cell">Assigned to</th>
            <th className="hidden px-4 py-2.5 font-normal md:table-cell">Priority</th>
            <th className="hidden px-4 py-2.5 font-normal sm:table-cell">Due</th>
            <th className="px-4 py-2.5 font-normal">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tasks.map((task) => (
            <tr key={task.id} className="hover:bg-page">
              <td className="px-4 py-3">
                <button type="button" onClick={() => onOpen(task)} className="text-left font-semibold break-words hover:underline">
                  {task.title}
                </button>
              </td>
              <td className="hidden px-4 py-3 sm:table-cell">
                {task.assignee ? (
                  <span className="flex items-center gap-2">
                    <Avatar name={task.assignee.name} src={task.assignee.avatar} />
                    {task.assignee.name}
                  </span>
                ) : <span className="text-ink-soft">Nobody</span>}
              </td>
              <td className="hidden px-4 py-3 md:table-cell"><PriorityBadge priority={task.priority} /></td>
              <td className="hidden px-4 py-3 whitespace-nowrap sm:table-cell">
                {task.dueDate ? formatDay(task.dueDate) : <span className="text-ink-soft">None</span>}
              </td>
              <td className="px-4 py-3"><StatusBadge status={task.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
