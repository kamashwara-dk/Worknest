'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useTaskCache } from '@/hooks/useTaskCache';
import { trpc } from '@/lib/trpc/client';
import { dayFromInput, dayKey, PRIORITY_LABEL, STATUS_LABEL } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { Task, TaskStatus } from '@/types';

const schema = z.object({
  title: z.string().trim().min(1, 'Give the task a title').max(200, 'Keep the title under 200 characters'),
  description: z.string().max(10_000, 'That description is too long'),
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  dueDate: z.string(),
  assigneeId: z.string(),
  tags: z.string(),
});
type FormValues = z.infer<typeof schema>;

export function parseTags(value: string): string[] {
  return [...new Set(value.split(',').map((t) => t.trim()).filter(Boolean))].slice(0, 20);
}

function TaskForm({ task, initialStatus, close }: { task: Task | null; initialStatus: TaskStatus; close: () => void }) {
  const cache = useTaskCache();
  const { data: members } = trpc.users.list.useQuery();
  const { data: me } = trpc.users.me.useQuery();
  const role = useWorkspaceStore((s) => s.workspaceRole);
  const [confirming, setConfirming] = useState(false);
  const canDelete = !!task && !!me && (task.creatorId === me.id || role === 'OWNER');

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? initialStatus,
      priority: task?.priority ?? 'MEDIUM',
      dueDate: task?.dueDate ? dayKey(task.dueDate) : '',
      assigneeId: task?.assigneeId ?? '',
      tags: task?.tags.join(', ') ?? '',
    },
  });

  const saved = (message: string) => (result: Task) => {
    cache.put(result);
    toast.success(message);
    close();
  };
  const onError = (e: { message: string }) => toast.error(e.message);
  const create = trpc.tasks.create.useMutation({ onSuccess: saved('Task created'), onError });
  const update = trpc.tasks.update.useMutation({ onSuccess: saved('Task saved'), onError });
  const remove = trpc.tasks.delete.useMutation({
    onSuccess: (_result, { id }) => {
      cache.drop(id);
      toast.success('Task deleted');
      close();
    },
    onError,
  });

  const onSubmit = (values: FormValues) => {
    const payload = {
      ...values,
      description: values.description.trim() || null,
      dueDate: values.dueDate ? dayFromInput(values.dueDate) : null,
      assigneeId: values.assigneeId || null,
      tags: parseTags(values.tags),
    };
    if (task) update.mutate({ id: task.id, ...payload });
    else create.mutate(payload);
  };

  // Someone who has left the workspace is still shown, so saving does not silently unassign them.
  const formerAssignee =
    task?.assignee && members && !members.some((m) => m.id === task.assigneeId) ? task.assignee : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Field label="Title" error={errors.title?.message}>
        {(field) => <Input {...field} {...register('title')} autoFocus />}
      </Field>
      <Field label="Description" error={errors.description?.message}>
        {(field) => <Textarea {...field} rows={4} {...register('description')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assigned to">
          {(field) => (
            <Select {...field} {...register('assigneeId')} key={members ? 'ready' : 'loading'}>
              <option value="">Nobody yet</option>
              {formerAssignee && <option value={formerAssignee.id}>{formerAssignee.name} (left)</option>}
              {members?.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === me?.id ? ' (you)' : ''}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Due date">
          {(field) => <Input {...field} type="date" {...register('dueDate')} />}
        </Field>
        <Field label="Status">
          {(field) => (
            <Select {...field} {...register('status')}>
              {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Priority">
          {(field) => (
            <Select {...field} {...register('priority')}>
              {Object.entries(PRIORITY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Tags" hint="Separate tags with commas">
        {(field) => <Input {...field} {...register('tags')} />}
      </Field>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {canDelete && (
          <Button variant="quiet" className="-ml-3 text-red hover:bg-red-wash hover:text-red" onClick={() => setConfirming(true)}>
            Delete task
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" loading={create.isPending || update.isPending}>{task ? 'Save task' : 'Create task'}</Button>
        </div>
      </div>

      {task && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete this task?"
          description={`“${task.title}” will be removed for everyone. This can’t be undone.`}
          confirmLabel="Delete task"
          pending={remove.isPending}
          onConfirm={() => remove.mutate({ id: task.id })}
        />
      )}
    </form>
  );
}

export function TaskDialog({
  open, task, initialStatus = 'TODO', onClose,
}: {
  open: boolean;
  task: Task | null;
  initialStatus?: TaskStatus;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} title={task ? 'Edit task' : 'New task'}>
      <TaskForm key={task?.id ?? 'new'} task={task} initialStatus={initialStatus} close={onClose} />
    </Dialog>
  );
}
