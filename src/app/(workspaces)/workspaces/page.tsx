'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Plus } from 'lucide-react';
import { PlainShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { ErrorState, SkeletonList } from '@/components/ui/Page';
import { useSignOut } from '@/hooks/useSignOut';
import { trpc } from '@/lib/trpc/client';
import { ROLE_LABEL } from '@/lib/utils';

export default function WorkspacesPage() {
  const signOut = useSignOut();
  const workspaces = trpc.workspaces.list.useQuery();
  const empty = workspaces.data?.length === 0;

  return (
    <PlainShell actions={<Button variant="quiet" onClick={() => void signOut()}>Sign out</Button>}>
      <h1 className="text-3xl">{empty ? 'Join your team, or start one' : 'Your workspaces'}</h1>

      <div className="mt-6">
        {workspaces.isLoading ? (
          <SkeletonList rows={2} />
        ) : workspaces.isError ? (
          <ErrorState onRetry={() => void workspaces.refetch()} />
        ) : !empty && (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {workspaces.data!.map((w) => (
              <li key={w.id}>
                <Link href={`/w/${w.slug}/dashboard`} className="group flex items-center gap-3 px-4 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-bold break-words group-hover:underline">{w.name}</span>
                    <span className="text-ink-soft">
                      {ROLE_LABEL[w.role]}, {w._count.memberships} {w._count.memberships === 1 ? 'person' : 'people'}
                    </span>
                  </span>
                  <ChevronRight size={20} aria-hidden className="text-ink-soft" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <JoinByCode />
        <section>
          <h2 className="text-xl">Start a workspace</h2>
          <p className="mt-1 mb-4 text-ink-soft">You’ll be the owner and can invite people.</p>
          <Button asChild variant={empty ? 'primary' : 'secondary'}>
            <Link href="/workspaces/new"><Plus size={18} aria-hidden /> Create workspace</Link>
          </Button>
        </section>
      </div>
    </PlainShell>
  );
}

function JoinByCode() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const join = trpc.workspaces.joinByCode.useMutation({
    onSuccess: ({ workspace }) => {
      void utils.workspaces.list.invalidate();
      router.push(`/w/${workspace.slug}/dashboard`);
    },
    onError: (e) => setError(e.message),
  });

  return (
    <section>
      <h2 className="text-xl">Join with a code</h2>
      <form
        className="mt-3 flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!code.trim()) return setError('Enter the code you were given');
          join.mutate({ code: code.trim() });
        }}
      >
        <Field label="Join code" className="min-w-0 flex-1" error={error}>
          {(field) => (
            <Input {...field} autoComplete="off" autoCapitalize="characters" value={code} onChange={(e) => { setCode(e.target.value); setError(undefined); }} />
          )}
        </Field>
        <Button type="submit" variant="secondary" className="mt-[1.85rem]" loading={join.isPending}>Join</Button>
      </form>
    </section>
  );
}
