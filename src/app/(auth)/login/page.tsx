import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/LoginForm';
import { safeNext } from '@/lib/safeNext';

export const metadata: Metadata = { title: 'Sign in' };

type Search = { next?: string | string[]; error?: string | string[] };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { next, error } = await searchParams;
  return (
    <AuthShell title="Sign in">
      <LoginForm next={safeNext([next].flat()[0])} linkFailed={!!error} />
    </AuthShell>
  );
}
