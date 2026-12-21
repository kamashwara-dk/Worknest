import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/AuthShell';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Set a new password' };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return (
      <AuthShell title="This link has expired" description="Reset links work once, and only in the browser that asked for them.">
        <Button asChild><Link href="/login">Ask for a new link</Link></Button>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Set a new password" description={`For ${user.email}`}>
      <ResetPasswordForm />
    </AuthShell>
  );
}
