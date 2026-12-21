'use client';

import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event { prompt: () => Promise<unknown> }
declare global {
  interface Window { installPrompt?: InstallPromptEvent | null }
}

const CHANGED = 'installpromptchange';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** Safari on iPhone and iPad has no install prompt, so people need the steps instead. */
function read(): 'prompt' | 'steps' | null {
  if (window.matchMedia('(display-mode: standalone)').matches) return null;
  if (window.installPrompt) return 'prompt';
  const apple = /iPhone|iPad/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return apple ? 'steps' : null;
}

/** How this browser can install WorkNest. The root layout's script catches the browser's prompt. */
export function useInstall() {
  const way = useSyncExternalStore(subscribe, read, () => null);

  const prompt = async () => {
    const event = window.installPrompt;
    // A prompt can only be shown once.
    window.installPrompt = null;
    window.dispatchEvent(new Event(CHANGED));
    await event?.prompt();
  };

  return { way, prompt };
}
