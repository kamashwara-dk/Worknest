'use client';

import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, IconButton } from './Button';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** `modal` is centred; `right` and `left` are full-height side panels. */
  side?: 'modal' | 'right' | 'left';
  className?: string;
  children: React.ReactNode;
}

const placement = {
  modal:
    'inset-x-4 top-[max(1rem,8vh)] mx-auto max-h-[calc(100dvh-2rem-8vh)] max-w-lg rounded-lg border border-line animate-pop',
  right: 'inset-y-0 right-0 w-[min(26rem,100vw)] border-l border-line pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] animate-sheet-right',
  left: 'inset-y-0 left-0 w-[min(19rem,88vw)] border-r border-line pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] animate-sheet-left',
};

/** Radix handles focus trapping, Escape and returning focus to the trigger. */
export function Dialog({ open, onOpenChange, title, description, side = 'modal', className, children }: DialogProps) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-50 bg-scrim animate-fade" />
        <Radix.Content
          {...(!description && { 'aria-describedby': undefined })}
          className={cn('fixed z-50 flex flex-col bg-surface text-ink shadow-xl focus:outline-none', placement[side], className)}
        >
          <div className="flex items-start gap-3 px-5 pt-5 pb-3">
            <div className="min-w-0 flex-1">
              <Radix.Title className="text-xl">{title}</Radix.Title>
              {description && (
                <Radix.Description className="mt-1 text-[0.9375rem] text-ink-soft">{description}</Radix.Description>
              )}
            </div>
            <Radix.Close asChild>
              <IconButton label="Close" size="icon-sm"><X size={18} /></IconButton>
            </Radix.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

/** Asks before something that cannot be undone. */
export function ConfirmDialog({
  open, onOpenChange, title, description, confirmLabel, pending, onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description} className="max-w-md">
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant="danger" loading={pending} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Dialog>
  );
}
