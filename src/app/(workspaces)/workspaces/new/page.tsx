'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormError } from '@/components/auth/GoogleButton';
import { PlainShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { trpc } from '@/lib/trpc/client';

export default function NewWorkspacePage() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const create = trpc.workspaces.create.useMutation({
    onSuccess: (workspace) => {
      void utils.workspaces.list.invalidate();
      router.push(`/w/${workspace.slug}/dashboard`);
    },
  });

  return (
    <PlainShell>
      <h1 className="text-3xl">Create a workspace</h1>
      <form
        noValidate
        className="mt-6 max-w-sm space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2) return setError('Use at least 2 characters');
          create.mutate({ name: name.trim() });
        }}
      >
        <FormError>{create.isError && 'The workspace was not created. Try again in a moment.'}</FormError>
        <Field label="Workspace name" error={error} hint="Your team or company name. You can change it later.">
          {(field) => <Input {...field} autoFocus maxLength={80} value={name} onChange={(e) => { setName(e.target.value); setError(undefined); }} />}
        </Field>
        <div className="flex gap-2">
          <Button type="submit" loading={create.isPending || create.isSuccess}>Create workspace</Button>
          <Button asChild variant="secondary"><Link href="/workspaces">Cancel</Link></Button>
        </div>
      </form>
    </PlainShell>
  );
}
