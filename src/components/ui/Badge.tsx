import { cn, LEAVE_STATUS_LABEL, PRIORITY_LABEL, STATUS_LABEL } from '@/lib/utils';
import type { LeaveStatus, Priority, TaskStatus } from '@/types';

const tones = {
  neutral: 'bg-sunken text-ink',
  teal: 'bg-teal-wash text-ink',
  solid: 'bg-teal text-on-teal',
  red: 'bg-red-wash text-red',
  outline: 'border border-line-strong text-ink-soft',
};

export function Badge({ tone = 'neutral', className, ...props }: React.ComponentProps<'span'> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-sm leading-tight whitespace-nowrap', tones[tone], className)}
      {...props}
    />
  );
}

/** Only priorities that should interrupt someone get a coloured badge. */
export function PriorityBadge({ priority }: { priority: Priority }) {
  const tone = priority === 'URGENT' ? 'red' : priority === 'HIGH' ? 'neutral' : 'outline';
  return <Badge tone={tone}>{PRIORITY_LABEL[priority]}</Badge>;
}

export const STATUS_DOT: Record<TaskStatus, string> = {
  TODO: 'bg-todo', IN_PROGRESS: 'bg-doing', IN_REVIEW: 'bg-review', DONE: 'bg-done',
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className={cn('size-2.5 rounded-full', STATUS_DOT[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  const tone = { PENDING: 'teal', APPROVED: 'solid', REJECTED: 'red', CANCELLED: 'outline' } as const;
  return <Badge tone={tone[status]}>{LEAVE_STATUS_LABEL[status]}</Badge>;
}

export function Count({ value, className }: { value: number; className?: string }) {
  if (value <= 0) return null;
  return (
    <span className={cn('grid h-5 min-w-5 place-items-center rounded-full bg-teal px-1.5 text-xs font-semibold text-on-teal tabular-nums', className)}>
      {value > 99 ? '99+' : value}
    </span>
  );
}
