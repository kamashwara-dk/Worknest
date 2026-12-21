'use client';

import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'worknest-theme';

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

const read = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** The <html> attribute is the single source of truth, so every consumer stays in step. */
export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => 'light');

  const setTheme = (next: Theme) => {
    if (next === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private browsing: the choice lasts for this page only.
    }
  };

  return { theme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}
