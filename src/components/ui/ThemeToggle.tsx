'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { IconButton } from './Button';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <IconButton label={dark ? 'Use light theme' : 'Use dark theme'} className={className} onClick={toggleTheme}>
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </IconButton>
  );
}
