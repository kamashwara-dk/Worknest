'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileText, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/Field';
import { EmptyState, ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { Segmented } from '@/components/ui/Tabs';
import { trpc } from '@/lib/trpc/client';
import { formatRelativeTime } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

export default function DocumentsPage() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const base = `/w/${useWorkspaceStore((s) => s.workspaceSlug)}/documents`;
  const { data: me } = trpc.users.me.useQuery();
  const docs = trpc.documents.list.useQuery();
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'mine' | 'others'>('all');

  const create = trpc.documents.create.useMutation({
    onSuccess: (doc) => { void utils.documents.list.invalidate(); router.push(`${base}/${doc.id}`); },
    onError: (e) => toast.error(e.message),
  });
  const newButton = (
    <Button loading={create.isPending} onClick={() => create.mutate({ title: 'Untitled document' })}>
      <Plus size={18} aria-hidden /> New document
    </Button>
  );

  const visible = (docs.data ?? []).filter((d) =>
    d.title.toLowerCase().includes(search.trim().toLowerCase()) &&
    (show === 'all' || (d.authorId === me?.id) === (show === 'mine')));

  return (
    <>
      <PageHeader title="Documents" description="Private until you share them with the workspace." actions={newButton} />

      {docs.isLoading ? (
        <SkeletonList />
      ) : docs.isError ? (
        <ErrorState message={docs.error.message} onRetry={() => void docs.refetch()} />
      ) : docs.data!.length === 0 ? (
        <EmptyState title="No documents yet" action={newButton}>
          Write down how something works, or what was agreed. You choose who can read it.
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchInput label="Search titles" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-52 flex-1 sm:max-w-72" />
            <Segmented
              label="Show"
              value={show}
              onChange={setShow}
              options={[{ value: 'all', label: 'All' }, { value: 'mine', label: 'Mine' }, { value: 'others', label: 'Shared with me' }]}
            />
          </div>
          {visible.length === 0 ? (
            <EmptyState title="No documents match">Try another title, or show all documents.</EmptyState>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface px-4 shadow-card">
              {visible.map((doc) => (
                <li key={doc.id}>
                  <Link href={`${base}/${doc.id}`} className="group flex items-center gap-3 px-1 py-3.5">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-teal-wash text-teal"><FileText size={20} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words group-hover:underline">{doc.title}</span>
                      <span className="block text-[0.9375rem] text-ink-soft">
                        {doc.authorId === me?.id ? 'You' : doc.author.name}, updated {formatRelativeTime(doc.updatedAt)}
                      </span>
                    </span>
                    {!doc.isPublic && <Badge tone="outline">Private</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
