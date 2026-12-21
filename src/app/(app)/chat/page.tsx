'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Thread } from '@/components/chat/Thread';
import { ThreadList, type ThreadRef } from '@/components/chat/ThreadList';
import { SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/store/useChatStore';

/** The open thread is in the URL: ?channel=id, ?dm=id, or ?with=userId to start one. */
export default function ChatPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const utils = trpc.useUtils();
  const setActiveThread = useChatStore((s) => s.setActiveThread);

  const channels = trpc.chat.channels.list.useQuery();
  const conversations = trpc.chat.dm.conversations.useQuery();

  const channelId = params.get('channel');
  const dmId = params.get('dm');
  const withUser = params.get('with');
  const chosen: ThreadRef | null =
    channelId ? { kind: 'channel', id: channelId } : dmId ? { kind: 'dm', id: dmId } : null;
  // Wide screens have room for a thread beside the list, so open the first channel.
  const fallback = channels.data?.[0];
  const thread = chosen ?? (fallback && !withUser ? { kind: 'channel' as const, id: fallback.id } : null);

  const open = (next: ThreadRef) => router.push(`${pathname}?${next.kind}=${next.id}`, { scroll: false });

  const { mutate: start } = trpc.chat.dm.getOrCreate.useMutation({
    onSuccess: (conversation) => {
      void utils.chat.dm.conversations.invalidate();
      router.replace(`${pathname}?dm=${conversation.id}`, { scroll: false });
    },
    onError: (e) => { toast.error(e.message); router.replace(pathname); },
  });
  useEffect(() => {
    if (withUser) start({ otherUserId: withUser });
  }, [withUser, start]);

  const threadId = thread?.id ?? null;
  const isChosen = !!chosen;
  useEffect(() => {
    // On a phone an unchosen thread is hidden, so its messages have not been read.
    const visible = isChosen || window.matchMedia('(min-width: 1024px)').matches;
    setActiveThread(visible ? threadId : null);
    return () => setActiveThread(null);
  }, [threadId, isChosen, setActiveThread]);

  const channel = thread?.kind === 'channel' ? channels.data?.find((c) => c.id === thread.id) : undefined;
  const conversation = thread?.kind === 'dm' ? conversations.data?.find((c) => c.id === thread.id) : undefined;
  const title = channel ? `#${channel.name}` : conversation?.other.name ?? 'Conversation';

  return (
    <div className="-mx-4 flex h-[calc(100dvh-11rem-env(safe-area-inset-bottom))] short:-mt-4 short:h-[calc(100dvh-6.5rem-env(safe-area-inset-bottom))] overflow-hidden border-y border-line bg-surface sm:mx-0 sm:rounded-lg sm:border lg:h-[calc(100dvh-8.5rem)]">
      <div className={cn('w-full shrink-0 border-line lg:block lg:w-72 lg:border-r', isChosen && 'hidden')}>
        <ThreadList active={thread} onSelect={open} />
      </div>
      <div className={cn('min-w-0 flex-1 lg:block', !isChosen && 'hidden')}>
        {thread ? (
          <Thread
            key={thread.id}
            thread={thread}
            title={title}
            description={channel?.description}
            onBack={() => router.push(pathname, { scroll: false })}
          />
        ) : (
          <div className="p-4"><SkeletonList rows={3} /></div>
        )}
      </div>
    </div>
  );
}
