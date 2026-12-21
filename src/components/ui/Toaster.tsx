'use client';

import { Toaster as Sonner } from 'sonner';
import { useTheme } from '@/hooks/useTheme';

export function Toaster() {
  const { theme } = useTheme();
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      mobileOffset={{ bottom: 76 }}
      toastOptions={{
        style: {
          background: 'var(--surface)',
          border: '1px solid var(--line-strong)',
          borderRadius: '6px',
          color: 'var(--ink)',
          fontFamily: 'var(--font-sans)',
          fontSize: '0.9375rem',
        },
      }}
    />
  );
}
