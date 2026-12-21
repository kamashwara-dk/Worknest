'use client';

import { useState } from 'react';
import { cn, getInitials, personColor } from '@/lib/utils';

const sizes = {
  xs: 'size-5 text-[0.625rem]',
  sm: 'size-7 text-xs',
  md: 'size-9 text-sm',
  lg: 'size-14 text-lg',
  xl: 'size-24 text-3xl',
};

/** Older accounts store a generated ui-avatars.com link; initials drawn here replace those. */
const isPhoto = (src?: string | null): src is string => !!src && !src.includes('ui-avatars.com');

export function Avatar({
  name, src, size = 'sm', online, className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  online?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = isPhoto(src) && src !== failedSrc;

  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      {showPhoto ? (
        // Photos come from any host a profile points at, which next/image cannot allow-list.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className={cn('rounded-full bg-sunken object-cover', sizes[size])}
        />
      ) : (
        <span
          aria-hidden
          className={cn('grid place-items-center rounded-full font-semibold text-white', sizes[size])}
          style={{ backgroundColor: personColor(name) }}
        >
          {getInitials(name)}
        </span>
      )}
      {online !== undefined && (
        <span
          className={cn(
            'absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-surface',
            online ? 'bg-done' : 'bg-line-strong'
          )}
        >
          <span className="sr-only">{online ? 'Online' : 'Offline'}</span>
        </span>
      )}
    </span>
  );
}
