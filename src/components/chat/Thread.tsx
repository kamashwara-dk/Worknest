'use client';

import { useMemo, useRef, useState } from 'react';
import { format, isSameDay, isToday, isYesterday } from 'date-fns';
import { ArrowLeft, SendHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { ErrorState, SkeletonList } from '@/components/ui/Page';
import {
  appendMessage, confirmMessage, flattenPages, OPTIMISTIC_PREFIX, PAGE_SIZE, removeMessage,
} from '@/lib/messageCache';
import { trpc } from '@/lib/trpc/client';
import { formatTime } from '@/lib/utils';
import type { Message } from '@/types';
import type { ThreadRef } from './ThreadList';

type Pages = { messages: Message[]; nextCursor?: string }[];

const GROUP_GAP_MS = 5 * 60_000;
// Keeps an open thread current even where Supabase Realtime is not switched on.
const FALLBACK_REFRESH_MS = 5_000;

function useThread({ kind, id }: ThreadRef) {
  const utils = trpc.useUtils();
  const options = { getNextPageParam: (page: { nextCursor?: string }) => page.nextCursor, refetchInterval: FALLBACK_REFRESH_MS };
  const channel = trpc.chat.messages.list.useInfiniteQuery(
    { channelId: id, limit: PAGE_SIZE }, { ...options, enabled: kind === 'channel' });
  const dm = trpc.chat.dm.messages.useInfiniteQuery(
    { conversationId: id, limit: PAGE_SIZE }, { ...options, enabled: kind === 'dm' });
  const query = kind === 'channel' ? channel : dm;

  const update = (change: (pages: Pages) => Pages) => {
    if (kind === 'channel') {
      utils.chat.messages.list.setInfiniteData({ channelId: id, limit: PAGE_SIZE },
        (d) => d && { ...d, pages: change(d.pages) as typeof d.pages });
    } else {
      utils.chat.dm.messages.setInfiniteData({ conversationId: id, limit: PAGE_SIZE },
        (d) => d && { ...d, pages: change(d.pages) as typeof d.pages });
    }
  };

  const toChannel = trpc.chat.messages.send.useMutation();
  const toPerson = trpc.chat.dm.send.useMutation();
  const post = (content: string): Promise<Message> =>
    kind === 'channel'
      ? toChannel.mutateAsync({ channelId: id, content })
      : toPerson.mutateAsync({ conversationId: id, content });

  const send = async (content: string, me: { id: string; name: string; avatar: string | null }) => {
    const tempId = `${OPTIMISTIC_PREFIX}${crypto.randomUUID()}`;
    const draft = {
      id: tempId,
      content,
      senderId: me.id,
      channelId: kind === 'channel' ? id : null,
      conversationId: kind === 'dm' ? id : null,
      createdAt: new Date(),
      editedAt: null,
      sender: me,
    } as Message;

    update((pages) => appendMessage(pages, draft));
    try {
      const saved = await post(content);
      // A background refresh may have dropped the draft, so add the message if it is not there.
      update((pages) => appendMessage(confirmMessage(pages, tempId, saved), saved));
      if (kind === 'dm') void utils.chat.dm.conversations.invalidate();
    } catch (error) {
      update((pages) => removeMessage(pages, tempId));
      throw error;
    }
  };

  return { query, send };
}

function dayLabel(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEEE d MMMM');
}

export function Thread({
  thread, title, description, onBack,
}: {
  thread: ThreadRef;
  title: string;
  description?: string | null;
  onBack: () => void;
}) {
  const { query, send } = useThread(thread);
  const { data: me } = trpc.users.me.useQuery();
  const [text, setText] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const messages = useMemo(() => flattenPages((query.data?.pages ?? []) as Pages), [query.data]);

  const submit = async () => {
    const content = text.trim();
    if (!content || !me) return;
    setText('');
    box.current?.focus();
    try {
      await send(content, { id: me.id, name: me.name, avatar: me.avatar });
    } catch {
      // Give the words back so nothing has to be typed again.
      setText((current) => current || content);
      toast.error('Your message was not sent. Check your connection and send it again.');
    }
  };

  return (
    <section aria-label={title} className="flex h-full min-w-0 flex-col">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3 short:py-1.5">
        <IconButton label="Back to conversations" size="icon-sm" className="-ml-1.5 lg:hidden" onClick={onBack}>
          <ArrowLeft size={18} />
        </IconButton>
        <div className="min-w-0">
          <h1 className="truncate text-lg">{title}</h1>
          {description && <p className="truncate text-sm text-ink-soft short:hidden">{description}</p>}
        </div>
      </header>

      {/* Reversed so the browser keeps the view pinned to the newest message, and still when older ones load above. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4 py-4" tabIndex={0} role="log" aria-label="Messages">
        <div>
          {query.isLoading ? (
            <SkeletonList rows={3} className="h-10" />
          ) : query.isError ? (
            <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
          ) : messages.length === 0 ? (
            <p className="text-ink-soft">No messages yet. Say what you need, or say hello.</p>
          ) : (
            <>
              {query.hasNextPage && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mb-4"
                  loading={query.isFetchingNextPage}
                  onClick={() => void query.fetchNextPage()}
                >
                  Load older messages
                </Button>
              )}
              <ol>
                {messages.map((message, i) => {
                  const previous = messages[i - 1];
                  const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt);
                  const grouped = !newDay && previous.senderId === message.senderId &&
                    message.createdAt.getTime() - previous.createdAt.getTime() < GROUP_GAP_MS;
                  const name = message.sender?.name ?? 'Someone';
                  return (
                    <li key={message.id}>
                      {newDay && (
                        <p className="my-4 flex items-center gap-3 text-sm text-ink-soft before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
                          {dayLabel(message.createdAt)}
                        </p>
                      )}
                      <div className={grouped ? 'pl-12' : 'mt-4 flex gap-3'}>
                        {!grouped && <Avatar name={name} src={message.sender?.avatar} size="md" />}
                        <div className="min-w-0 flex-1">
                          {!grouped && (
                            <p className="flex items-baseline gap-2">
                              <span className="font-semibold">{name}</span>
                              <time dateTime={message.createdAt.toISOString()} className="text-sm text-ink-soft">
                                {formatTime(message.createdAt)}
                              </time>
                            </p>
                          )}
                          <p className={`max-w-prose break-words whitespace-pre-wrap ${message.id.startsWith(OPTIMISTIC_PREFIX) ? 'text-ink-soft' : ''}`}>
                            {message.content}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      </div>

      <form className="flex items-end gap-2 border-t border-line p-3 short:py-1.5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Textarea
          ref={box}
          aria-label={`Message ${title}`}
          placeholder={`Message ${title}`}
          rows={1}
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          className="field-sizing-content max-h-40 min-h-10 resize-none"
        />
        <IconButton type="submit" label="Send message" variant="primary" disabled={!text.trim() || !me}>
          <SendHorizontal size={18} />
        </IconButton>
      </form>
    </section>
  );
}
