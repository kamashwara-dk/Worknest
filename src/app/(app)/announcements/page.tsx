'use client';

import { useState } from 'react';
import { Pin, PinOff, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AnnouncementDialog } from '@/components/announcements/AnnouncementDialog';
import { PriorityBadge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { Tab, Tabs, TabsContent, TabsList } from '@/components/ui/Tabs';
import { trpc } from '@/lib/trpc/client';
import { formatRelativeTime, isManagerRole } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { Priority } from '@/types';

interface Item {
  id: string;
  title: string;
  body: string;
  priority: Priority;
  pinned: boolean;
  createdAt: Date;
  author: { name: string } | null;
}

export default function AnnouncementsPage() {
  const utils = trpc.useUtils();
  const isManager = isManagerRole(useWorkspaceStore((s) => s.workspaceRole));
  const { data: me } = trpc.users.me.useQuery();
  const [tab, setTab] = useState('workspace');
  const [writing, setWriting] = useState(false);
  const [deleting, setDeleting] = useState<Item | null>(null);

  const workspace = trpc.announcements.list.useQuery({ limit: 50 });
  const everyone = trpc.announcements.global.list.useQuery({ limit: 50 });
  const everywhere = tab === 'everyone';
  const canPost = everywhere ? !!me?.isSuperAdmin : isManager;
  // The WorkNest-wide tab only matters once something is posted there.
  const showEveryone = !!everyone.data?.length || !!me?.isSuperAdmin;

  const refresh = () => void utils.announcements.invalidate();
  const onError = (e: { message: string }) => toast.error(e.message);
  const removed = { onSuccess: () => { toast.success('Announcement deleted'); setDeleting(null); refresh(); }, onError };
  const removeWorkspace = trpc.announcements.delete.useMutation(removed);
  const removeEveryone = trpc.announcements.global.delete.useMutation(removed);
  const update = trpc.announcements.update.useMutation({ onSuccess: refresh, onError });

  const postButton = canPost && (
    <Button onClick={() => setWriting(true)}><Plus size={18} aria-hidden /> New announcement</Button>
  );

  const list = (query: { data?: Item[]; isLoading: boolean; isError: boolean; refetch: () => unknown }, canPin: boolean) => {
    if (query.isLoading) return <SkeletonList rows={3} className="h-24" />;
    if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
    if (!query.data?.length) {
      return (
        <EmptyState title="No announcements yet" action={postButton}>
          {canPost ? 'Post something everyone should know.' : 'News from your managers will appear here.'}
        </EmptyState>
      );
    }
    return (
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface px-5 shadow-card">
        {query.data.map((item) => (
          <li key={item.id} className="flex gap-4 py-5">
            <article className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {item.pinned && <Pin size={16} aria-label="Pinned" className="text-teal" />}
                <h2 className="text-lg break-words">{item.title}</h2>
                {(item.priority === 'URGENT' || item.priority === 'HIGH') && <PriorityBadge priority={item.priority} />}
              </div>
              <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">{item.body}</p>
              <p className="mt-2 text-sm text-ink-soft">
                {item.author ? `${item.author.name}, ` : ''}{formatRelativeTime(item.createdAt)}
              </p>
            </article>
            {canPost && (
              <div className="flex shrink-0">
                {canPin && (
                  <IconButton
                    label={item.pinned ? `Unpin “${item.title}”` : `Pin “${item.title}”`}
                    size="icon-sm"
                    onClick={() => update.mutate({ id: item.id, pinned: !item.pinned })}
                  >
                    {item.pinned ? <PinOff size={16} /> : <Pin size={16} />}
                  </IconButton>
                )}
                <IconButton label={`Delete “${item.title}”`} size="icon-sm" onClick={() => setDeleting(item)}><Trash2 size={16} /></IconButton>
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <PageHeader title="Announcements" actions={postButton} />

      {showEveryone ? (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-4">
            <Tab value="workspace">This workspace</Tab>
            <Tab value="everyone">From WorkNest</Tab>
          </TabsList>
          <TabsContent value="workspace">{list(workspace, true)}</TabsContent>
          <TabsContent value="everyone">{list(everyone, false)}</TabsContent>
        </Tabs>
      ) : list(workspace, true)}

      <AnnouncementDialog open={writing} everywhere={everywhere} onClose={() => setWriting(false)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this announcement?"
        description={`“${deleting?.title}” will be removed for everyone. This can’t be undone.`}
        confirmLabel="Delete announcement"
        pending={removeWorkspace.isPending || removeEveryone.isPending}
        onConfirm={() => deleting && (everywhere ? removeEveryone : removeWorkspace).mutate({ id: deleting.id })}
      />
    </>
  );
}
