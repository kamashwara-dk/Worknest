import { cn } from '@/lib/utils';

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7 shrink-0', className)}>
      <rect width="32" height="32" rx="7" className="fill-teal" />
      <path
        d="M7 10l4.2 12L16 12.5 20.8 22 25 10"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-teal"
      />
    </svg>
  );
}

/** `compact` keeps only the mark on phones, where the header is tight. */
export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight', className)}>
      <Mark />
      {compact ? <span className="sr-only sm:not-sr-only">WorkNest</span> : 'WorkNest'}
    </span>
  );
}
