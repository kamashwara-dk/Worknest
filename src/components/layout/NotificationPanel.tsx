'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { trpc } from '@/lib/trpc/client';
import { cn, formatRelativeTime } from '@/lib/utils';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useUIStore } from '@/store/useUIStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { Notification } from '@/types';

export function NotificationPanel() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const slug = useWorkspaceStore((s) => s.workspaceSlug);
  const { notificationPanelOpen, setNotificationPanelOpen } = useUIStore();
  const { notifications, unreadCount, markRead, markAllRead } = useNotificationStore();

  const onError = () => {
    toast.error('Could not update notifications. Try again.');
    void utils.notifications.list.invalidate();
  };
  const markReadMutation = trpc.notifications.markRead.useMutation({ onError });
  const markAllReadMutation = trpc.notifications.markAllRead.useMutation({ onMutate: markAllRead, onError });
  const clearMutation = trpc.notifications.clear.useMutation({
    onSuccess: () => utils.notifications.list.invalidate(),
    onError,
  });

  const open = (notification: Notification) => {
    if (!notification.read) {
      markRead(notification.id);
      markReadMutation.mutate({ id: notification.id });
    }
    if (notification.link) {
      // Older notifications stored the workspace id where the slug belongs.
      router.push(notification.link.replace(/^\/w\/[^/]+/, `/w/${slug}`));
      setNotificationPanelOpen(false);
    }
  };

  const hasRead = notifications.some((n) => n.read);

  return (
    <Dialog open={notificationPanelOpen} onOpenChange={setNotificationPanelOpen} title="Notifications" side="right">
      {notifications.length === 0 ? (
        <p className="text-ink-soft">Nothing yet. Assigned tasks, leave decisions and announcements will show up here.</p>
      ) : (
        <>
          <div className="mb-2 flex gap-2">
            <Button size="sm" variant="secondary" disabled={unreadCount === 0} onClick={() => markAllReadMutation.mutate()}>
              Mark all as read
            </Button>
            <Button size="sm" variant="quiet" disabled={!hasRead} loading={clearMutation.isPending} onClick={() => clearMutation.mutate()}>
              Clear read
            </Button>
          </div>
          <ul className="-mx-2">
            {notifications.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="flex w-full gap-3 rounded-md px-2 py-3 text-left hover:bg-sunken">
                  <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-teal')}>
                    {!n.read && <span className="sr-only">Unread</span>}
                  </span>
                  <span className="min-w-0">
                    <span className={cn('block', !n.read && 'font-semibold')}>{n.title}</span>
                    <span className="block text-[0.9375rem] break-words text-ink-soft">{n.body}</span>
                    <span className="block text-sm text-ink-soft">{formatRelativeTime(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
