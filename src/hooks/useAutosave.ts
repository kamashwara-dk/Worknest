'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed';

/**
 * Collects changes and saves them after a short pause, when the tab is hidden, and when
 * the page is left. Saves never overlap, so an older one cannot land after a newer one.
 */
export function useAutosave<T extends object>(save: (changes: Partial<T>) => Promise<unknown>, delay = 800) {
  const [state, setState] = useState<SaveState>('saved');
  const pending = useRef<Partial<T> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const running = useRef(false);
  const latestSave = useRef(save);
  useEffect(() => { latestSave.current = save; });

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (running.current) return;
    running.current = true;
    while (pending.current) {
      const changes = pending.current;
      pending.current = null;
      setState('saving');
      try {
        await latestSave.current(changes);
        setState('saved');
      } catch {
        // Anything typed during the failed save is newer, so it wins.
        pending.current = { ...changes, ...(pending.current as Partial<T> | null) };
        setState('failed');
        break;
      }
    }
    running.current = false;
  }, []);

  const queue = useCallback((changes: Partial<T>) => {
    pending.current = { ...pending.current, ...changes };
    setState('unsaved');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), delay);
  }, [delay, flush]);

  /** Drops unsaved changes, for when the thing being edited is deleted. */
  const discard = useCallback(() => {
    clearTimeout(timer.current);
    pending.current = null;
  }, []);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') void flush(); };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!pending.current && !running.current) return;
      void flush();
      e.preventDefault();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onLeave);
      void flush();
    };
  }, [flush]);

  return { state, queue, flush, discard };
}
