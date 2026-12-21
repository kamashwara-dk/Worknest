export const NEXT_COOKIE = 'wn_next';

/** Returns `value` only when it is a path on this site; otherwise the fallback. */
export function safeNext(value: string | null | undefined, fallback = '/workspaces'): string {
  if (!value || !value.startsWith('/')) return fallback;
  try {
    const url = new URL(value, 'http://internal.invalid');
    if (url.host !== 'internal.invalid') return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

/**
 * Remembers where to go after an email link or OAuth round trip. A cookie keeps the
 * provider's redirect URL constant, so it always matches the Supabase allow list.
 */
export function rememberNext(path: string) {
  document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(path)}; path=/; max-age=3600; samesite=lax`;
}
