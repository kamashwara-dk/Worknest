'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { ErrorState, SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { formatDay } from '@/lib/utils';

async function copy(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error('Your browser blocked copying.');
  }
}

/** Owner only: one code to say out loud, and links to paste. */
export function JoinSection() {
  return (
    <div className="space-y-8">
      <JoinCode />
      <InviteLinks />
    </div>
  );
}

function JoinCode() {
  const utils = trpc.useUtils();
  const code = trpc.workspaces.getJoinCode.useQuery();
  const [confirming, setConfirming] = useState(false);
  const onError = (e: { message: string }) => toast.error(e.message);
  const regenerate = trpc.workspaces.regenerateJoinCode.useMutation({
    onSuccess: (data) => { utils.workspaces.getJoinCode.setData(undefined, data); setConfirming(false); toast.success('New code ready'); },
    onError,
  });
  const toggle = trpc.workspaces.toggleJoinCode.useMutation({
    onSuccess: (data) => {
      utils.workspaces.getJoinCode.setData(undefined, data);
      toast.success(data.joinCodeEnabled ? 'The code works again' : 'The code is off');
    },
    onError,
  });

  if (code.isLoading) return <SkeletonList rows={1} />;
  if (!code.data) return <ErrorState onRetry={() => void code.refetch()} />;
  const { joinCode, joinCodeEnabled } = code.data;

  return (
    <div>
      <h3 className="text-lg">Join code</h3>
      <p className="mt-1 text-ink-soft">
        {joinCodeEnabled ? 'Anyone with this code can join as a member.' : 'The code is off, so nobody can join with it.'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className={`mr-2 font-display text-2xl font-bold tracking-wide ${joinCodeEnabled ? '' : 'text-ink-soft line-through'}`}>{joinCode}</code>
        {joinCodeEnabled && <Button size="sm" variant="secondary" onClick={() => void copy(joinCode, 'Code copied')}>Copy code</Button>}
        <Button size="sm" variant="secondary" onClick={() => setConfirming(true)}>Get a new code</Button>
        <Button size="sm" variant="secondary" loading={toggle.isPending} onClick={() => toggle.mutate()}>
          {joinCodeEnabled ? 'Turn off' : 'Turn on'}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Get a new join code?"
        description="The current code stops working straight away. People who already joined stay."
        confirmLabel="Get a new code"
        pending={regenerate.isPending}
        onConfirm={() => regenerate.mutate()}
      />
    </div>
  );
}

function InviteLinks() {
  const utils = trpc.useUtils();
  const links = trpc.workspaces.inviteLinks.list.useQuery();
  const [creating, setCreating] = useState(false);
  const refresh = () => void utils.workspaces.inviteLinks.list.invalidate();
  const onError = (e: { message: string }) => toast.error(e.message);
  const deactivate = trpc.workspaces.inviteLinks.deactivate.useMutation({
    onSuccess: () => { toast.success('Link turned off'); refresh(); }, onError,
  });
  const remove = trpc.workspaces.inviteLinks.delete.useMutation({
    onSuccess: () => { toast.success('Link deleted'); refresh(); }, onError,
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg">Invite links</h3>
        <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>New link</Button>
      </div>
      {links.isLoading && <SkeletonList rows={1} />}
      {links.isError && <ErrorState onRetry={() => void links.refetch()} />}
      {links.data?.length === 0 && <p className="mt-1 text-ink-soft">No links yet. A link can expire, or stop after a number of people.</p>}
      {!!links.data?.length && (
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {links.data.map((link) => {
            const ended = !link.isActive ? 'Off'
              : link.expiresAt && link.expiresAt < new Date() ? 'Expired'
              : link.maxUses !== null && link.useCount >= link.maxUses ? 'Used up'
              : null;
            const name = link.label ?? 'Invite link';
            return (
              <li key={link.id} className="flex flex-wrap items-center gap-2 py-3">
                <div className="min-w-48 flex-1">
                  <p className="flex items-center gap-2 font-semibold">{name} {ended && <Badge tone="outline">{ended}</Badge>}</p>
                  <p className="text-[0.9375rem] text-ink-soft">
                    {link.maxUses === null ? `${link.useCount} joined` : `${link.useCount} of ${link.maxUses} joined`}
                    {link.expiresAt ? `, works until ${formatDay(link.expiresAt)}` : ', never expires'}
                  </p>
                </div>
                {ended ? (
                  <Button size="sm" variant="quiet" aria-label={`Delete ${name}`} onClick={() => remove.mutate({ id: link.id })}>Delete</Button>
                ) : (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => void copy(`${window.location.origin}/invite/${link.token}`, 'Link copied')}>Copy link</Button>
                    <Button size="sm" variant="quiet" aria-label={`Turn off ${name}`} onClick={() => deactivate.mutate({ id: link.id })}>Turn off</Button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={creating} onOpenChange={setCreating} title="New invite link" className="max-w-md">
        <LinkForm close={() => setCreating(false)} />
      </Dialog>
    </div>
  );
}

function LinkForm({ close }: { close: () => void }) {
  const utils = trpc.useUtils();
  const [label, setLabel] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [days, setDays] = useState('7');
  const create = trpc.workspaces.inviteLinks.create.useMutation({
    onSuccess: () => { toast.success('Link ready to copy'); void utils.workspaces.inviteLinks.list.invalidate(); close(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate({
          label: label.trim() || undefined,
          maxUses: maxUses ? Number(maxUses) : undefined,
          expiresInDays: days ? Number(days) : undefined,
        });
      }}
    >
      <Field label="Name" hint="Only you see this">
        {(field) => <Input {...field} autoFocus maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Works for">
          {(field) => (
            <Select {...field} value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="1">1 day</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="">No end date</option>
            </Select>
          )}
        </Field>
        <Field label="Most people" hint="Empty for no limit">
          {(field) => <Input {...field} type="number" min={1} step={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />}
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>Cancel</Button>
        <Button type="submit" loading={create.isPending}>Create link</Button>
      </div>
    </form>
  );
}
