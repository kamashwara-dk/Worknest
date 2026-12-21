'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { FormError } from './GoogleButton';

const LINK_PROBLEM = {
  deactivated: 'It has been turned off by the workspace owner.',
  expired: 'It has expired.',
  max_uses_reached: 'It has been used by as many people as it allows.',
};

const EMAIL_PROBLEM = {
  EXPIRED: 'It has expired. Ask for a new one.',
  REVOKED: 'It was withdrawn by the workspace.',
  ACCEPTED: 'It has already been used.',
};

/** A token is either a shareable link or a personal email invitation, so both are looked up. */
export function AcceptInvite({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [error, setError] = useState<string>();
  const link = trpc.workspaces.inviteLinks.preview.useQuery({ token }, { retry: false });
  const invitation = trpc.invitations.byToken.useQuery({ token }, { retry: false, enabled: link.isError });

  const options = {
    onSuccess: ({ workspace }: { workspace: { slug: string } }) => {
      void utils.workspaces.list.invalidate();
      router.replace(`/w/${workspace.slug}/dashboard`);
    },
    onError: (e: { message: string }) => setError(e.message),
  };
  const acceptLink = trpc.workspaces.inviteLinks.accept.useMutation(options);
  const acceptEmail = trpc.invitations.accept.useMutation(options);

  if (link.isLoading || invitation.isLoading) return <SkeletonList rows={2} />;

  const found = link.data ?? invitation.data;
  const problem = link.data
    ? link.data.reason && LINK_PROBLEM[link.data.reason as keyof typeof LINK_PROBLEM]
    : invitation.data
      ? invitation.data.status !== 'PENDING' && EMAIL_PROBLEM[invitation.data.status]
      : 'Check that you have the whole link, or ask for a new one.';

  if (!found || problem) {
    return (
      <>
        <h1 className="text-3xl">This invitation doesn’t work</h1>
        <p className="mt-2 text-ink-soft">{problem}</p>
        <Button asChild variant="secondary" className="mt-6"><Link href="/workspaces">Go to your workspaces</Link></Button>
      </>
    );
  }

  const inviter = link.data?.createdBy.name ?? invitation.data?.invitedBy.name;
  return (
    <>
      <h1 className="text-3xl break-words">Join {found.workspace.name}</h1>
      <p className="mt-2 text-ink-soft">{inviter} invited you. You’ll join as {email}.</p>
      <div className="mt-6 space-y-4">
        <FormError>{error}</FormError>
        <Button
          loading={acceptLink.isPending || acceptEmail.isPending}
          onClick={() => { setError(undefined); (link.data ? acceptLink : acceptEmail).mutate({ token }); }}
        >
          Join workspace
        </Button>
      </div>
    </>
  );
}
