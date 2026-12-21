'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Lock, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { DocumentEditor } from '@/components/documents/DocumentEditor';
import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Page';
import { useAutosave } from '@/hooks/useAutosave';
import { trpc } from '@/lib/trpc/client';
import { formatRelativeTime } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { DocumentDetail } from '@/types';

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const listHref = `/w/${useWorkspaceStore((s) => s.workspaceSlug)}/documents`;
  const doc = trpc.documents.byId.useQuery({ id }, { retry: false, refetchOnWindowFocus: false });
  const { data: me } = trpc.users.me.useQuery();

  return (
    <>
      <Link href={listHref} className="mb-4 inline-flex items-center gap-1.5 text-ink-soft hover:text-ink hover:underline">
        <ArrowLeft size={16} aria-hidden /> Documents
      </Link>
      {doc.isLoading || !me ? (
        <><Skeleton className="mb-6 h-10 max-w-md" /><Skeleton className="h-80" /></>
      ) : doc.data ? (
        <DocumentView key={id} doc={doc.data} isAuthor={doc.data.authorId === me.id} listHref={listHref} />
      ) : doc.error?.data?.code === 'NOT_FOUND' || doc.error?.data?.code === 'FORBIDDEN' ? (
        <EmptyState title="You can’t open this document" action={<Button asChild variant="secondary"><Link href={listHref}>All documents</Link></Button>}>
          It may have been deleted, or its author keeps it private.
        </EmptyState>
      ) : (
        <ErrorState onRetry={() => void doc.refetch()} />
      )}
    </>
  );
}

const SAVE_LABEL = { saved: 'Saved', unsaved: 'Editing', saving: 'Saving', failed: 'Not saved' };

function DocumentView({ doc, isAuthor, listHref }: { doc: DocumentDetail; isAuthor: boolean; listHref: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [title, setTitle] = useState(doc.title);
  // The editor keeps its own text; later saves must not reset it.
  const [initialContent] = useState(doc.content);
  const [confirming, setConfirming] = useState(false);

  const { state, queue, flush, discard } = useAutosave<{ title: string; content: string }>(async (changes) => {
    // Updated first, so coming straight back never shows the text from before the save.
    utils.documents.byId.setData({ id: doc.id }, (d) => d && { ...d, ...changes });
    // The plain client keeps working after this page unmounts.
    await utils.client.documents.update.mutate({ id: doc.id, ...changes });
    void utils.documents.list.invalidate();
  });

  const share = trpc.documents.togglePublic.useMutation({
    onSuccess: (saved) => {
      utils.documents.byId.setData({ id: doc.id }, (d) => d && { ...d, isPublic: saved.isPublic });
      void utils.documents.list.invalidate();
      toast.success(saved.isPublic ? 'Everyone in the workspace can read this' : 'Only you can read this now');
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = trpc.documents.delete.useMutation({
    onSuccess: () => {
      discard();
      void utils.documents.list.invalidate();
      toast.success('Document deleted');
      router.replace(listHref);
    },
    onError: (e) => toast.error(e.message),
  });

  if (!isAuthor) {
    return (
      <article>
        <h1 className="text-3xl break-words">{doc.title}</h1>
        <p className="mt-1 mb-8 text-ink-soft">
          By {doc.author.name}, updated {formatRelativeTime(doc.updatedAt)}. Only {doc.author.name} can edit it.
        </p>
        <DocumentEditor content={initialContent} editable={false} onChange={() => {}} />
      </article>
    );
  }

  return (
    <article>
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <input
          aria-label="Title"
          value={title}
          maxLength={200}
          onChange={(e) => {
            setTitle(e.target.value);
            // A title is required, so an empty one waits until something is typed.
            if (e.target.value.trim()) queue({ title: e.target.value.trim() });
          }}
          className="min-w-60 flex-1 rounded-sm bg-transparent font-display text-3xl font-bold tracking-tight outline-offset-4"
        />
        <div className="flex items-center gap-2">
          <span role="status" className={state === 'failed' ? 'text-red' : 'text-ink-soft'}>{SAVE_LABEL[state]}</span>
          {state === 'failed' && <Button size="sm" variant="secondary" onClick={() => void flush()}>Try again</Button>}
          <Button size="sm" variant="secondary" loading={share.isPending} onClick={() => share.mutate({ id: doc.id })}>
            {doc.isPublic ? <Lock size={15} aria-hidden /> : <Users size={15} aria-hidden />}
            {doc.isPublic ? 'Make private' : 'Share with workspace'}
          </Button>
          <IconButton label="Delete document" size="icon-sm" onClick={() => setConfirming(true)}><Trash2 size={17} /></IconButton>
        </div>
      </div>

      <DocumentEditor content={initialContent} editable onChange={(content) => queue({ content })} />

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this document?"
        description={`“${title || 'Untitled'}” will be removed for everyone. This can’t be undone.`}
        confirmLabel="Delete document"
        pending={remove.isPending}
        onConfirm={() => remove.mutate({ id: doc.id })}
      />
    </article>
  );
}
