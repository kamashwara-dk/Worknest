import type { Metadata } from 'next';
import Link from 'next/link';
import { PlainShell } from '@/components/auth/AuthShell';
import { AcceptInvite } from '@/components/auth/AcceptInvite';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Join a workspace', robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) return <PlainShell><AcceptInvite token={token} email={user.email ?? ''} /></PlainShell>;

  const next = encodeURIComponent(`/invite/${encodeURIComponent(token)}`);
  return (
    <PlainShell>
      <h1 className="text-3xl">You’ve been invited to a workspace</h1>
      <p className="mt-2 max-w-[52ch] text-ink-soft">
        Sign in or create an account to join. If the invitation came by email, use that same address.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild><Link href={`/register?next=${next}`}>Create an account</Link></Button>
        <Button asChild variant="secondary"><Link href={`/login?next=${next}`}>Sign in</Link></Button>
      </div>
    </PlainShell>
  );
}
