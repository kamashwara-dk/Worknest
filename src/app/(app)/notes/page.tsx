'use client';

import { useState } from 'react';
import { Pin, PinOff, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Field, Input, SearchInput, Select, Textarea } from '@/components/ui/Field';
import { EmptyState, ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { parseTags } from '@/components/tasks/TaskDialog';
import { trpc } from '@/lib/trpc/client';
import { formatRelativeTime, isManagerRole } from '@/lib/utils';
import type { Note } from '@/types';

export default function NotesPage() {
  const utils = trpc.useUtils();
  const notes = trpc.notes.list.useQuery();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Note | 'new' | null>(null);
  const [sharing, setSharing] = useState<Note | null>(null);

  const pin = trpc.notes.pin.useMutation({
    onSuccess: () => void utils.notes.invalidate(),
    onError: (e) => toast.error(e.message),
  });

  const q = search.trim().toLowerCase();
  const visible = (notes.data ?? []).filter((n) =>
    !q || [n.title, n.content, ...n.tags].some((text) => text.toLowerCase().includes(q)));
  const newButton = <Button onClick={() => setOpen('new')}><Plus size={18} aria-hidden /> New note</Button>;

  return (
    <>
      <PageHeader title="My notes" description="Only you can see these, in every workspace." actions={newButton} />

      {notes.isLoading ? (
        <SkeletonList />
      ) : notes.isError ? (
        <ErrorState message={notes.error.message} onRetry={() => void notes.refetch()} />
      ) : notes.data!.length === 0 ? (
        <EmptyState title="No notes yet" action={newButton}>
          Keep something for yourself. You can turn it into an announcement later.
        </EmptyState>
      ) : (
        <>
          <SearchInput label="Search notes" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4 sm:max-w-72" />
          {visible.length === 0 && <EmptyState title="No notes match">Try a different word.</EmptyState>}
          <ul className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((note) => (
              <li key={note.id} className="flex items-start gap-1 rounded-md border border-line bg-surface p-4">
                <button type="button" onClick={() => setOpen(note)} className="group min-w-0 flex-1 text-left">
                  <span className="block font-display font-bold break-words group-hover:underline">{note.title}</span>
                  {note.content && <span className="mt-1 line-clamp-6 break-words whitespace-pre-wrap">{note.content}</span>}
                  {note.tags.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-1">{note.tags.map((t) => <Badge key={t} tone="outline">{t}</Badge>)}</span>
                  )}
                  <span className="mt-2 block text-sm text-ink-soft">Edited {formatRelativeTime(note.updatedAt)}</span>
                </button>
                <IconButton
                  label={note.pinned ? `Unpin “${note.title}”` : `Pin “${note.title}”`}
                  size="icon-sm"
                  className={note.pinned ? '-mt-1.5 -mr-1.5 text-teal' : '-mt-1.5 -mr-1.5'}
                  onClick={() => pin.mutate({ id: note.id })}
                >
                  {note.pinned ? <PinOff size={16} /> : <Pin size={16} />}
                </IconButton>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={!!open} onOpenChange={() => setOpen(null)} title={open === 'new' ? 'New note' : 'Edit note'}>
        {open && (
          <NoteForm
            note={open === 'new' ? null : open}
            close={() => setOpen(null)}
            onShare={(note) => { setOpen(null); setSharing(note); }}
          />
        )}
      </Dialog>
      <Dialog
        open={!!sharing}
        onOpenChange={() => setSharing(null)}
        title="Post as an announcement"
        description="Everyone in the workspace you choose will be notified. The note itself stays private."
        className="max-w-md"
      >
        {sharing && <ShareForm note={sharing} close={() => setSharing(null)} />}
      </Dialog>
    </>
  );
}

function NoteForm({ note, close, onShare }: { note: Note | null; close: () => void; onShare: (note: Note) => void }) {
  const utils = trpc.useUtils();
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [tags, setTags] = useState(note?.tags.join(', ') ?? '');
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);

  const done = (message: string) => () => { toast.success(message); void utils.notes.invalidate(); close(); };
  const onError = (e: { message: string }) => toast.error(e.message);
  const create = trpc.notes.create.useMutation({ onSuccess: done('Note saved'), onError });
  const update = trpc.notes.update.useMutation({ onSuccess: done('Note saved'), onError });
  const remove = trpc.notes.delete.useMutation({ onSuccess: done('Note deleted'), onError });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return setError('Give the note a title');
        const values = { title: title.trim(), content, tags: parseTags(tags) };
        if (note) update.mutate({ id: note.id, ...values });
        else create.mutate(values);
      }}
    >
      <Field label="Title" error={error}>
        {(field) => <Input {...field} autoFocus maxLength={200} value={title} onChange={(e) => { setTitle(e.target.value); setError(undefined); }} />}
      </Field>
      <Field label="Note">
        {(field) => <Textarea {...field} rows={8} value={content} onChange={(e) => setContent(e.target.value)} />}
      </Field>
      <Field label="Tags" hint="Separate tags with commas">
        {(field) => <Input {...field} value={tags} onChange={(e) => setTags(e.target.value)} />}
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        {note && (
          <>
            <Button variant="quiet" className="-ml-3 text-red hover:bg-red-wash hover:text-red" onClick={() => setConfirming(true)}>Delete note</Button>
            {note.content.trim() && <Button variant="quiet" onClick={() => onShare(note)}>Post as announcement</Button>}
          </>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" loading={create.isPending || update.isPending}>Save note</Button>
        </div>
      </div>
      {note && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete this note?"
          description={`“${note.title}” will be gone for good.`}
          confirmLabel="Delete note"
          pending={remove.isPending}
          onConfirm={() => remove.mutate({ id: note.id })}
        />
      )}
    </form>
  );
}

function ShareForm({ note, close }: { note: Note; close: () => void }) {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.workspaces.list.useQuery();
  const workspaces = (data ?? []).filter((w) => isManagerRole(w.role));
  const [chosen, setChosen] = useState('');
  const workspaceId = chosen || workspaces[0]?.id;

  const share = trpc.announcements.shareFromNote.useMutation({
    onSuccess: () => { toast.success('Announcement posted'); void utils.announcements.invalidate(); close(); },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <SkeletonList rows={1} />;
  if (!workspaceId) {
    return <p>You need to be a manager, admin or owner of a workspace to post an announcement there.</p>;
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => { e.preventDefault(); share.mutate({ workspaceId, title: note.title, body: note.content }); }}
    >
      <Field label="Workspace">
        {(field) => (
          <Select {...field} value={workspaceId} onChange={(e) => setChosen(e.target.value)}>
            {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>Cancel</Button>
        <Button type="submit" loading={share.isPending}>Post announcement</Button>
      </div>
    </form>
  );
}
