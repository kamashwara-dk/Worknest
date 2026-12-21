'use client';

import { useEffect, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { trpc } from '@/lib/trpc/client';
import { useChatStore } from '@/store/useChatStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { appendMessage, OPTIMISTIC_PREFIX, PAGE_SIZE, parseDbTimestamp } from '@/lib/messageCache';
import type { Message, Notification } from '@/types';

type Row<T extends { createdAt: Date }> = Omit<T, 'createdAt'> & { createdAt: string };

/** New notifications for the signed-in user in the active workspace. */
function useNotificationFeed(workspaceId: string | null, userId: string | null) {
  const addNotification = useNotificationStore((s) => s.addNotification);

  useEffect(() => {
    if (!workspaceId || !userId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'Notification', filter: `userId=eq.${userId}` },
        ({ new: row }) => {
          const notification = row as Row<Notification>;
          if (notification.workspaceId !== workspaceId) return;
          addNotification({ ...notification, createdAt: parseDbTimestamp(notification.createdAt) });
        }
      )
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [workspaceId, userId, addNotification]);
}

/** Who in the workspace has WorkNest open right now. */
function usePresence(workspaceId: string | null, userId: string | null) {
  const setOnlineUsers = useChatStore((s) => s.setOnlineUsers);

  useEffect(() => {
    if (!workspaceId || !userId) return;
    const supabase = createClient();
    const channel = supabase.channel(`presence:${workspaceId}`, { config: { presence: { key: userId } } });
    channel
      .on('presence', { event: 'sync' }, () => setOnlineUsers(Object.keys(channel.presenceState())))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void channel.track({ userId });
      });
    return () => void supabase.removeChannel(channel);
  }, [workspaceId, userId, setOnlineUsers]);
}

/** Messages for every thread the user can open, so unread counts work on any page. */
function useMessageFeed(workspaceId: string | null, userId: string | null) {
  const utils = trpc.useUtils();
  const enabled = !!workspaceId && !!userId;
  const { data: channels } = trpc.chat.channels.list.useQuery(undefined, { enabled });
  // Refetched so conversations started by someone else appear without a reload.
  const { data: conversations } = trpc.chat.dm.conversations.useQuery(undefined, { enabled, refetchInterval: 60_000 });

  // A stable string keeps the subscription alive when lists refetch without changing.
  const threads = useMemo(
    () => [
      ...(channels ?? []).map((c) => `channelId:${c.id}`),
      ...(conversations ?? []).map((c) => `conversationId:${c.id}`),
    ].sort().join(','),
    [channels, conversations]
  );

  useEffect(() => {
    if (!enabled || !threads) return;
    const supabase = createClient();
    const feed = supabase.channel(`messages:${workspaceId}`);

    const receive = (row: Row<Message>) => {
      const threadId = row.channelId ?? row.conversationId;
      if (!threadId) return;
      const sender = utils.users.list.getData()?.find((m) => m.id === row.senderId);
      const message: Message = { ...row, createdAt: parseDbTimestamp(row.createdAt), sender };
      const own = row.senderId === userId;

      const update = <D extends { pages: { messages: Message[]; nextCursor?: string }[] }>(data: D | undefined) => {
        if (!data) return data;
        // The sender's own tab already shows this message and swaps it in on success.
        const pending = own && data.pages.some((p) =>
          p.messages.some((m) => m.id.startsWith(OPTIMISTIC_PREFIX) && m.content === message.content));
        return pending ? data : { ...data, pages: appendMessage(data.pages, message) };
      };

      if (row.channelId) {
        utils.chat.messages.list.setInfiniteData({ channelId: row.channelId, limit: PAGE_SIZE }, (d) => update(d) as typeof d);
      } else {
        utils.chat.dm.messages.setInfiniteData({ conversationId: threadId, limit: PAGE_SIZE }, (d) => update(d) as typeof d);
        void utils.chat.dm.conversations.invalidate();
      }

      if (!own && useChatStore.getState().activeThreadId !== threadId) {
        useChatStore.getState().incrementUnread(threadId);
      }
    };

    for (const thread of threads.split(',')) {
      const [column, id] = thread.split(':');
      feed.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'Message', filter: `${column}=eq.${id}` },
        ({ new: row }) => receive(row as Row<Message>)
      );
    }
    feed.subscribe();
    return () => void supabase.removeChannel(feed);
  }, [enabled, threads, workspaceId, userId, utils]);
}

/** Mounted once by the app frame. */
export function useWorkspaceRealtime(workspaceId: string | null, userId: string | null) {
  useNotificationFeed(workspaceId, userId);
  usePresence(workspaceId, userId);
  useMessageFeed(workspaceId, userId);
}
