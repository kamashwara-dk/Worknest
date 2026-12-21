'use client';

import * as Radix from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export const Tabs = Radix.Root;

export function TabsContent({ className, ...props }: Radix.TabsContentProps) {
  return <Radix.Content className={cn('focus-visible:outline-offset-4', className)} {...props} />;
}

export function TabsList({ className, ...props }: Radix.TabsListProps) {
  return <Radix.List className={cn('flex gap-5 overflow-x-auto border-b border-line', className)} {...props} />;
}

export function Tab({ className, ...props }: Radix.TabsTriggerProps) {
  return (
    <Radix.Trigger
      className={cn(
        '-mb-px flex items-center gap-2 border-b-2 border-transparent py-2.5 font-semibold whitespace-nowrap text-ink-soft hover:text-ink',
        'data-[state=active]:border-teal data-[state=active]:text-ink focus-visible:-outline-offset-2',
        className
      )}
      {...props}
    />
  );
}

/** A small set of mutually exclusive choices, such as a view or a date range. */
export function Segmented<T extends string>({
  label, value, onChange, options, className,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex rounded-md border border-line-strong bg-surface p-0.5', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className="h-8.5 flex-1 rounded-sm px-3 whitespace-nowrap text-[0.9375rem] font-semibold text-ink-soft hover:text-ink aria-pressed:bg-teal-wash aria-pressed:text-ink"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
