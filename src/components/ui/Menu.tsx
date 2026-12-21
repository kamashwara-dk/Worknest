'use client';

import * as Radix from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export const Menu = Radix.Root;
export const MenuTrigger = Radix.Trigger;

export function MenuContent({ className, ...props }: Radix.DropdownMenuContentProps) {
  return (
    <Radix.Portal>
      <Radix.Content
        sideOffset={6}
        collisionPadding={12}
        className={cn('z-50 min-w-52 rounded-lg border border-line bg-surface p-1 text-ink shadow-lg animate-pop', className)}
        {...props}
      />
    </Radix.Portal>
  );
}

export function MenuItem({ className, danger, ...props }: Radix.DropdownMenuItemProps & { danger?: boolean }) {
  return (
    <Radix.Item
      className={cn(
        'flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.9375rem] outline-none select-none',
        'data-highlighted:bg-sunken data-disabled:cursor-default data-disabled:opacity-50',
        danger && 'text-red data-highlighted:bg-red-wash',
        className
      )}
      {...props}
    />
  );
}

export function MenuLabel(props: Radix.DropdownMenuLabelProps) {
  return <Radix.Label className="px-2.5 pt-2 pb-1 text-sm text-ink-soft" {...props} />;
}

export function MenuSeparator() {
  return <Radix.Separator className="my-1 h-px bg-line" />;
}
