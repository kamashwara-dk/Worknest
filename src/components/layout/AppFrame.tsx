'use client';

import { useWorkspaceRealtime } from '@/hooks/useWorkspaceRealtime';
import { trpc } from '@/lib/trpc/client';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { CommandPalette } from './CommandPalette';
import { NotificationPanel } from './NotificationPanel';
import { MobileTabs, Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppFrame({ children }: { children: React.ReactNode }) {
  const workspaceId = useWorkspaceStore((s) => s.workspaceId);
  const { data: me } = trpc.users.me.useQuery();
  useWorkspaceRealtime(workspaceId, me?.id ?? null);

  return (
    <>
      <a
        href="#content"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="lg:pl-60">
        <Topbar />
        <main id="content" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none short:pt-4 short:pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-8 lg:pb-12">
          {children}
        </main>
      </div>
      <MobileTabs />
      <NotificationPanel />
      <CommandPalette />
    </>
  );
}
