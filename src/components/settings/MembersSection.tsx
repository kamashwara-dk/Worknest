'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { ErrorState, SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { formatDay, isManagerRole, ROLE_LABEL } from '@/lib/utils';
import type { WorkspaceRole } from '@/types';

export function MembersSection({ role }: { role: WorkspaceRole }) {
  const utils = trpc.useUtils();
  const members = trpc.workspaces.members.list.useQuery();
  const { data: me } = trpc.users.me.useQuery();
  const canManage = role === 'OWNER' || role === 'ADMIN';
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  const refresh = () => { void utils.workspaces.members.invalidate(); void utils.users.invalidate(); };
  const onError = (e: { message: string }) => { toast.error(e.message); refresh(); };
  const updateRole = trpc.workspaces.members.updateRole.useMutation({
    onSuccess: () => { toast.success('Role changed'); refresh(); }, onError,
  });
  const remove = trpc.workspaces.members.remove.useMutation({
    onSuccess: () => { toast.success(`Removed ${removing?.name}`); setRemoving(null); refresh(); }, onError,
  });

  if (members.isLoading) return <SkeletonList rows={3} />;
  if (members.isError) return <ErrorState onRetry={() => void members.refetch()} />;

  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {members.data!.map((m) => {
          // The owner's role is fixed, and changing your own could lock you out.
          const editable = canManage && m.role !== 'OWNER' && m.user.id !== me?.id;
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <Avatar name={m.user.name} src={m.user.avatar} size="md" />
              <div className="min-w-40 flex-1">
                <p className="font-semibold break-words">{m.user.name}{m.user.id === me?.id && ' (you)'}</p>
                <p className="text-[0.9375rem] break-all text-ink-soft">{m.user.email}</p>
              </div>
              {editable ? (
                <>
                  <Select
                    aria-label={`Role for ${m.user.name}`}
                    className="w-32"
                    value={m.role}
                    disabled={updateRole.isPending}
                    onChange={(e) => updateRole.mutate({ userId: m.user.id, role: e.target.value as 'ADMIN' | 'MANAGER' | 'MEMBER' })}
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="MANAGER">Manager</option>
                    <option value="MEMBER">Member</option>
                  </Select>
                  <Button size="sm" variant="quiet" aria-label={`Remove ${m.user.name}`} onClick={() => setRemoving(m.user)}>Remove</Button>
                </>
              ) : (
                <Badge>{ROLE_LABEL[m.role]}</Badge>
              )}
            </li>
          );
        })}
      </ul>
      {canManage && (
        <p className="mt-3 max-w-prose text-[0.9375rem] text-ink-soft">
          Managers can approve leave, post announcements and invite people. Admins can also change roles and remove people.
        </p>
      )}
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.name}?`}
        description="They lose access to this workspace straight away. Their tasks, messages and documents stay."
        confirmLabel="Remove from workspace"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate({ userId: removing.id })}
      />
      {isManagerRole(role) && <InviteByEmail />}
    </>
  );
}

function InviteByEmail() {
  const utils = trpc.useUtils();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const { data: pending } = trpc.invitations.list.useQuery();
  const refresh = () => void utils.invitations.invalidate();

  const send = trpc.invitations.send.useMutation({
    onSuccess: (invitation) => { toast.success(`Invited ${invitation.email}`); setEmail(''); refresh(); },
    onError: (e) => setError(e.data?.code === 'CONFLICT' ? 'They are already in this workspace' : 'The invitation was not sent. Try again.'),
  });
  const revoke = trpc.invitations.revoke.useMutation({
    onSuccess: () => { toast.success('Invitation withdrawn'); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/invite/${token}`);
      toast.success('Link copied');
    } catch {
      toast.error('Your browser blocked copying.');
    }
  };

  return (
    <div id="invite" className="mt-8 scroll-mt-20">
      <h3 className="text-lg">Invite by email</h3>
      <form
        noValidate
        className="mt-3 flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a full email address');
          send.mutate({ email: email.trim() });
        }}
      >
        <Field label="Email address" className="w-full max-w-80" error={error} hint="The link works for 7 days">
          {(field) => <Input {...field} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(undefined); }} />}
        </Field>
        <Button type="submit" className="mt-[1.85rem]" loading={send.isPending}>Send invitation</Button>
      </form>

      {!!pending?.length && (
        <>
          <h4 className="mt-6 mb-1 font-semibold">Waiting for a reply</h4>
          <ul className="divide-y divide-line border-y border-line">
            {pending.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center gap-2 py-2.5">
                <div className="min-w-40 flex-1">
                  <p className="break-all">{invitation.email}</p>
                  <p className="text-sm text-ink-soft">
                    {invitation.expiresAt < new Date() ? 'Expired' : 'Works until'} {formatDay(invitation.expiresAt)}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => void copy(invitation.token)}>Copy link</Button>
                <Button
                  size="sm"
                  variant="quiet"
                  loading={revoke.isPending && revoke.variables?.id === invitation.id}
                  onClick={() => revoke.mutate({ id: invitation.id })}
                >
                  Withdraw
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
