import type { Message } from '@/types';

interface Page {
  messages: Message[];
  nextCursor?: string;
}

export const PAGE_SIZE = 50;
export const OPTIMISTIC_PREFIX = 'optimistic-';

/** Page 0 is the newest; within a page messages run oldest to newest. */
export function flattenPages(pages: Page[]): Message[] {
  return [...pages].reverse().flatMap((page) => page.messages);
}

export function appendMessage<T extends Page>(pages: T[], message: Message): T[] {
  if (pages.length === 0 || pages.some((p) => p.messages.some((m) => m.id === message.id))) return pages;
  const [newest, ...older] = pages;
  return [{ ...newest, messages: [...newest.messages, message] }, ...older];
}

/** Swaps an optimistic message for the saved one, dropping a realtime copy that arrived first. */
export function confirmMessage<T extends Page>(pages: T[], tempId: string, saved: Message): T[] {
  return pages.map((page) => ({
    ...page,
    messages: page.messages
      .filter((m) => m.id !== saved.id)
      .map((m) => (m.id === tempId ? saved : m)),
  }));
}

export function removeMessage<T extends Page>(pages: T[], id: string): T[] {
  return pages.map((page) => ({ ...page, messages: page.messages.filter((m) => m.id !== id) }));
}

/** Realtime sends database timestamps without a timezone; they are UTC. */
export function parseDbTimestamp(value: string): Date {
  return new Date(/(Z|[+-]\d\d(:?\d\d)?)$/.test(value) ? value : `${value.replace(' ', 'T')}Z`);
}
