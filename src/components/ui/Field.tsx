'use client';

import { useId } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

const control =
  'w-full rounded-md border border-line-strong bg-surface text-ink text-base sm:text-[0.9375rem] transition-colors ' +
  'hover:border-ink-soft focus:border-teal focus:outline-2 focus:outline-offset-0 focus:outline-teal ' +
  'aria-invalid:border-red disabled:opacity-60';

interface ControlProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

/** Label, hint and error wired to one control. Spread the given props onto it. */
export function Field({
  label, error, hint, className, children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (props: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[0.9375rem] font-semibold">{label}</label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? noteId : undefined,
      })}
      {(error || hint) && (
        <p id={noteId} className={cn('mt-1.5 text-sm', error ? 'text-red' : 'text-ink-soft')}>{error ?? hint}</p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn(control, 'h-10 px-3', className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn(control, 'px-3 py-2 leading-normal', className)} {...props} />;
}

export function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      <select className={cn(control, 'h-10 appearance-none pl-3 pr-9')} {...props}>{children}</select>
      <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft" />
    </span>
  );
}

export function SearchInput({ label, className, ...props }: React.ComponentProps<'input'> & { label: string }) {
  return (
    <span className={cn('relative block', className)}>
      <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
      <input type="search" aria-label={label} placeholder={label} className={cn(control, 'h-10 pl-9 pr-3')} {...props} />
    </span>
  );
}

export function Checkbox({ label, className, ...props }: React.ComponentProps<'input'> & { label: React.ReactNode }) {
  const id = useId();
  return (
    <span className={cn('flex items-start gap-2.5', className)}>
      <input id={id} type="checkbox" className="mt-1 size-4 shrink-0 accent-teal" {...props} />
      <label htmlFor={id} className="text-[0.9375rem]">{label}</label>
    </span>
  );
}
