'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, CornerDownLeft, Flag, Hash, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useTaskCache } from '@/hooks/useTaskCache';
import { parseQuickTask, type QuickPart } from '@/lib/quickAdd';
import { trpc } from '@/lib/trpc/client';
import { cn, formatDay, PRIORITY_LABEL, todayAsDay } from '@/lib/utils';

/** One line of plain words becomes a task. Each part it understood is shown, and can be put back. */
export function QuickAdd({ className }: { className?: string }) {
  const cache = useTaskCache();
  const { data: members } = trpc.users.list.useQuery();
  const { data: me } = trpc.users.me.useQuery();
  const [text, setText] = useState('');
  const [ignored, setIgnored] = useState<ReadonlySet<QuickPart>>(new Set());

  const task = useMemo(
    () => parseQuickTask(text, members ?? [], todayAsDay(), me?.id, ignored),
    [text, members, me?.id, ignored]
  );
  const reset = () => { setText(''); setIgnored(new Set()); };

  const create = trpc.tasks.create.useMutation({
    onSuccess: (saved) => {
      cache.put(saved);
      toast.success(saved.assignee && saved.assigneeId !== me?.id ? `Added for ${saved.assignee.name}` : 'Task added');
      reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const parts = [
    task.dueDate && { part: 'due' as const, icon: CalendarDays, text: `Due ${formatDay(task.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })}` },
    task.assignee && { part: 'assignee' as const, icon: UserRound, text: task.assignee.name },
    task.priority && { part: 'priority' as const, icon: Flag, text: `${PRIORITY_LABEL[task.priority]} priority` },
    task.tags.length > 0 && { part: 'tags' as const, icon: Hash, text: task.tags.join(', ') },
  ].filter((p) => !!p);

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (!task.title || create.isPending) return;
        create.mutate({
          title: task.title.slice(0, 200), dueDate: task.dueDate, assigneeId: task.assignee?.id,
          priority: task.priority, tags: task.tags,
        });
      }}
    >
      <div className="flex items-center rounded-md border border-line-strong bg-surface pr-1.5 shadow-card focus-within:border-teal focus-within:outline-2 focus-within:outline-teal">
        <input
          aria-label="Add a task in your own words"
          aria-describedby="quick-add-help"
          value={text}
          maxLength={300}
          autoComplete="off"
          onChange={(e) => { setText(e.target.value); if (!e.target.value) setIgnored(new Set()); }}
          placeholder="Send the invoices to Milo Friday urgent"
          className="h-12 min-w-0 flex-1 bg-transparent px-4 text-base text-ink outline-none"
        />
        <Button type="submit" size="sm" loading={create.isPending} disabled={!task.title}>
          {!create.isPending && <CornerDownLeft size={15} aria-hidden />} Add
        </Button>
      </div>
      <div className="mt-2 flex min-h-8 flex-wrap items-center gap-2 text-sm" aria-live="polite">
        {parts.map(({ part, icon: Icon, text: label }) => (
          <button
            key={part}
            type="button"
            title="Put these words back in the title"
            onClick={() => setIgnored((all) => new Set([...all, part]))}
            className="group inline-flex h-7 items-center gap-1.5 rounded-full bg-teal-wash pr-2 pl-2.5 text-ink"
          >
            <Icon size={14} aria-hidden className="text-teal" />
            {label}
            <X size={13} aria-hidden className="text-ink-soft group-hover:text-ink" />
            <span className="sr-only">. Put back in the title</span>
          </button>
        ))}
        <span id="quick-add-help" className={cn('text-ink-soft', parts.length > 0 && 'sr-only')}>
          Write it as you would say it: who, when, how urgent, and a #tag.
        </span>
      </div>
    </form>
  );
}
