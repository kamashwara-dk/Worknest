'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SearchInput, Select } from '@/components/ui/Field';
import { EmptyState, ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { formatDay, isManagerRole, ROLE_LABEL } from '@/lib/utils';
import { useChatStore } from '@/store/useChatStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { Member } from '@/types';

export default function TeamPage() {
  const router = useRouter();
  const pathname = usePathname();
  const personId = useSearchParams().get('person');
  const { workspaceSlug, workspaceRole } = useWorkspaceStore();
  const online = useChatStore((s) => s.onlineUserIds);
  const { data: me } = trpc.users.me.useQuery();
  const members = trpc.users.list.useQuery();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');

  const all = members.data ?? [];
  const departments = [...new Set(all.map((m) => m.department).filter((d): d is string => !!d))].sort();
  const q = search.trim().toLowerCase();
  const visible = all.filter((m) =>
    (!department || m.department === department) &&
    (!q || [m.name, m.email, m.designation].some((v) => v?.toLowerCase().includes(q))));
  const person = all.find((m) => m.id === personId);

  return (
    <>
      <PageHeader
        title="People"
        description={members.data && `${all.length} in this workspace`}
        actions={isManagerRole(workspaceRole) && (
          <Button asChild><Link href={`/w/${workspaceSlug}/settings#invite`}>Invite people</Link></Button>
        )}
      />

      {members.isLoading ? (
        <SkeletonList />
      ) : members.isError ? (
        <ErrorState message={members.error.message} onRetry={() => void members.refetch()} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchInput label="Search people" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-52 flex-1 sm:max-w-72" />
            {departments.length > 1 && (
              <Select aria-label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-48">
                <option value="">Every department</option>
                {departments.map((d) => <option key={d}>{d}</option>)}
              </Select>
            )}
          </div>
          {visible.length === 0 ? (
            <EmptyState title="Nobody matches">Try part of a name, email or job title.</EmptyState>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`${pathname}?person=${m.id}`, { scroll: false })}
                    className="group flex w-full items-center gap-3.5 rounded-lg border border-line bg-surface p-4 text-left shadow-card transition-shadow hover:shadow-lift"
                  >
                    <Avatar name={m.name} src={m.avatar} size="lg" online={online.has(m.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold group-hover:underline">{m.name}{m.id === me?.id && ' (you)'}</span>
                      <span className="block truncate text-[0.9375rem] text-ink-soft">
                        {[m.designation, m.department].filter(Boolean).join(', ') || m.email}
                      </span>
                    </span>
                    {m.workspaceRole !== 'MEMBER' && <Badge>{ROLE_LABEL[m.workspaceRole]}</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Dialog
        side="right"
        open={!!person}
        onOpenChange={(open) => !open && router.replace(pathname, { scroll: false })}
        title={person?.name ?? ''}
      >
        {person && <Profile person={person} isMe={person.id === me?.id} slug={workspaceSlug!} />}
      </Dialog>
    </>
  );
}

function Profile({ person, isMe, slug }: { person: Member; isMe: boolean; slug: string }) {
  const links = [
    ['LinkedIn', person.linkedinUrl], ['GitHub', person.githubUrl], ['Twitter', person.twitterUrl], ['Website', person.websiteUrl],
  ].filter((l): l is [string, string] => !!l[1]);
  const facts: [string, React.ReactNode][] = [
    ['Role', ROLE_LABEL[person.workspaceRole]],
    ['Job title', person.designation],
    ['Department', person.department],
    ['Email', <a key="e" href={`mailto:${person.email}`} className="break-all text-teal underline">{person.email}</a>],
    ['Phone', person.phone && <a key="p" href={`tel:${person.phone}`} className="text-teal underline">{person.phone}</a>],
    ['Joined', formatDay(person.memberSince)],
  ];

  return (
    <>
      <Avatar name={person.name} src={person.avatar} size="xl" />
      {person.bio && <p className="mt-4 break-words whitespace-pre-wrap">{person.bio}</p>}
      <dl className="mt-5 divide-y divide-line border-y border-line">
        {facts.filter(([, value]) => value).map(([label, value]) => (
          <div key={label} className="flex gap-4 py-2.5">
            <dt className="w-24 shrink-0 text-ink-soft">{label}</dt>
            <dd className="min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
      {links.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-4">
          {links.map(([label, url]) => (
            <li key={label}><a href={url} target="_blank" rel="noopener noreferrer" className="text-teal underline">{label}</a></li>
          ))}
        </ul>
      )}
      <Button asChild className="mt-6">
        {isMe
          ? <Link href="/profile">Edit my profile</Link>
          : <Link href={`/w/${slug}/chat?with=${person.id}`}><MessageSquare size={17} aria-hidden /> Message</Link>}
      </Button>
    </>
  );
}
