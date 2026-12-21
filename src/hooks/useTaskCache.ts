'use client';

import { useQueryClient } from '@tanstack/react-query';
import { getQueryKey } from '@trpc/react-query';
import { trpc } from '@/lib/trpc/client';
import type { Task } from '@/types';

type TaskList = { tasks: Task[]; total: number };

/** Applies a saved change to every cached task list at once, then refetches in the background. */
export function useTaskCache() {
  const client = useQueryClient();
  const utils = trpc.useUtils();

  const change = (update: (list: TaskList) => TaskList) => {
    client.setQueriesData<TaskList>({ queryKey: getQueryKey(trpc.tasks.list) }, (list) => list && update(list));
    void utils.tasks.invalidate();
    void utils.plan.invalidate();
    void utils.analytics.invalidate();
  };

  return {
    put: (task: Task) => {
      utils.tasks.byId.setData({ id: task.id }, task);
      change(({ tasks, total }) =>
        tasks.some((t) => t.id === task.id)
          ? { tasks: tasks.map((t) => (t.id === task.id ? task : t)), total }
          : { tasks: [task, ...tasks], total: total + 1 });
    },
    drop: (id: string) => change(({ tasks, total }) => ({ tasks: tasks.filter((t) => t.id !== id), total: total - 1 })),
  };
}
