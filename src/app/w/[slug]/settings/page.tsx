'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { JoinSection } from '@/components/settings/JoinSection';
import { MembersSection } from '@/components/settings/MembersSection';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-line py-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-xl">{title}</h2>
        {description && <p className="mt-1 text-[0.9375rem] text-ink-soft">{description}</p>}
      </div>
      <div className="min-w-0 max-w-2xl">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { workspaceName, workspaceRole: role } = useWorkspaceStore();
  if (!role || !workspaceName) return null;

  return (
    <>
      <PageHeader title="Settings" description={workspaceName} />
      {(role === 'OWNER' || role === 'ADMIN') && (
        <Section title="Name"><WorkspaceName current={workspaceName} /></Section>
      )}
      <Section title="People"><MembersSection role={role} /></Section>
      {role === 'OWNER' && (
        <Section title="Ways to join" description="For adding a group without typing each address."><JoinSection /></Section>
      )}
      <Section title={role === 'OWNER' ? 'Delete workspace' : 'Leave workspace'}>
        {role === 'OWNER' ? <DeleteWorkspace name={workspaceName} /> : <LeaveWorkspace name={workspaceName} />}
      </Section>
    </>
  );
}

function WorkspaceName({ current }: { current: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [name, setName] = useState(current);
  const update = trpc.workspaces.update.useMutation({
    onSuccess: () => {
      toast.success('Name saved');
      void utils.workspaces.list.invalidate();
      // The layout reads the name on the server and passes it to every page.
      router.refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const trimmed = name.trim();
  const tooShort = trimmed.length < 2;

  return (
    <form className="flex items-start gap-2" onSubmit={(e) => { e.preventDefault(); if (!tooShort) update.mutate({ name: trimmed }); }}>
      <Field label="Workspace name" className="w-full max-w-80" error={tooShort ? 'Use at least 2 characters' : undefined}>
        {(field) => <Input {...field} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Button type="submit" className="mt-[1.85rem]" loading={update.isPending} disabled={tooShort || trimmed === current}>Save name</Button>
    </form>
  );
}

function useExit(message: string) {
  const router = useRouter();
  const utils = trpc.useUtils();
  return {
    onSuccess: () => {
      toast.success(message);
      void utils.workspaces.list.invalidate();
      useWorkspaceStore.getState().clearWorkspace();
      router.replace('/workspaces');
    },
    onError: (e: { message: string }) => toast.error(e.message),
  };
}

function LeaveWorkspace({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const leave = trpc.workspaces.members.leave.useMutation(useExit(`You left ${name}`));
  return (
    <>
      <p className="mb-4 text-ink-soft">You will need a new invitation to come back.</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>Leave workspace</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Leave ${name}?`}
        description="You lose access straight away. Your tasks, messages and documents stay with the team."
        confirmLabel="Leave workspace"
        pending={leave.isPending}
        onConfirm={() => leave.mutate()}
      />
    </>
  );
}

function DeleteWorkspace({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const remove = trpc.workspaces.delete.useMutation(useExit(`Deleted ${name}`));
  return (
    <>
      <p className="mb-4 text-ink-soft">This removes every task, message, document and leave record, for everyone.</p>
      <Button variant="danger" onClick={() => { setTyped(''); setOpen(true); }}>Delete workspace</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`Delete ${name}?`} description="This can’t be undone, and there is no backup to restore." className="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); if (typed === name) remove.mutate(); }}>
          <Field label={`Type “${name}” to confirm`}>
            {(field) => <Input {...field} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />}
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={typed !== name} loading={remove.isPending}>Delete workspace</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
