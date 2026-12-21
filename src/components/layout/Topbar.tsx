'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Bell, Inbox, Download, LogOut, Menu as MenuIcon, MessageCircleQuestion, Search, UserRound } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Count } from '@/components/ui/Badge';
import { IconButton } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useSignOut } from '@/hooks/useSignOut';
import { useInstall } from '@/hooks/useInstall';
import { trpc } from '@/lib/trpc/client';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useUIStore } from '@/store/useUIStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { FeedbackDialog } from './FeedbackDialog';

export function Topbar() {
  const router = useRouter();
  const signOut = useSignOut();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { way: installWay, prompt: promptInstall } = useInstall();
  const workspaceId = useWorkspaceStore((s) => s.workspaceId);
  const { setNavOpen, setNotificationPanelOpen, setCommandPaletteOpen } = useUIStore();
  const { unreadCount, setNotifications, setUnreadCount } = useNotificationStore();

  const { data: me } = trpc.users.me.useQuery();
  const { data: notifications } = trpc.notifications.list.useQuery(
    { limit: 30 },
    // Realtime adds new ones instantly; this covers projects where it is not switched on.
    { enabled: !!workspaceId, refetchInterval: 30_000 }
  );

  useEffect(() => {
    if (!notifications) return;
    setNotifications(notifications.notifications);
    setUnreadCount(notifications.unreadCount);
  }, [notifications, setNotifications, setUnreadCount]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandPaletteOpen]);

  return (
    <header className="sticky top-0 z-20 flex h-14 short:h-12 items-center gap-2 border-b border-line bg-page px-4 lg:px-8">
      <IconButton label="Open menu" className="-ml-2 lg:hidden" onClick={() => setNavOpen(true)}>
        <MenuIcon size={20} />
      </IconButton>

      {workspaceId && (
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-9 w-full min-w-0 max-w-80 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-ink-soft hover:border-ink-soft"
        >
          <Search size={16} aria-hidden />
          <span className="flex-1 truncate text-left">Search or jump to</span>
          <kbd className="hidden font-sans text-sm sm:inline">Ctrl K</kbd>
        </button>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <ThemeToggle />
        {workspaceId && (
          <span className="relative">
            <IconButton
              label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              onClick={() => setNotificationPanelOpen(true)}
            >
              <Bell size={20} />
            </IconButton>
            <Count value={unreadCount} className="pointer-events-none absolute -top-0.5 -right-0.5" />
          </span>
        )}

        <Menu>
          <MenuTrigger aria-label="Your account" className="grid size-10 place-items-center rounded-md hover:bg-sunken">
            <Avatar name={me?.name ?? ''} src={me?.avatar} />
          </MenuTrigger>
          <MenuContent align="end" className="w-64">
            <div className="px-2.5 py-2">
              <p className="truncate font-semibold">{me?.name}</p>
              <p className="truncate text-sm text-ink-soft">{me?.email}</p>
            </div>
            <MenuSeparator />
            <MenuItem onSelect={() => router.push('/profile')}><UserRound size={16} aria-hidden /> My profile</MenuItem>
            {installWay && (
              <MenuItem
                onSelect={() => installWay === 'prompt'
                  ? void promptInstall()
                  : toast('In your browser’s Share menu, choose “Add to Home Screen”.', { duration: 10_000 })}
              >
                <Download size={16} aria-hidden /> Install the app
              </MenuItem>
            )}
            <MenuItem onSelect={() => setFeedbackOpen(true)}><MessageCircleQuestion size={16} aria-hidden /> Send feedback</MenuItem>
            {me?.isSuperAdmin && (
              <MenuItem onSelect={() => router.push('/admin/feedback')}><Inbox size={16} aria-hidden /> Read feedback</MenuItem>
            )}
            <MenuSeparator />
            <MenuItem onSelect={() => void signOut()}><LogOut size={16} aria-hidden /> Sign out</MenuItem>
          </MenuContent>
        </Menu>
      </div>
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </header>
  );
}
