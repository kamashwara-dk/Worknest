import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Wordmark } from '@/components/ui/Wordmark';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6">
      <Wordmark className="mb-10" />
      <h1 className="text-3xl">There is no page here</h1>
      <p className="mt-2 text-ink-soft">The link may be old, or the page may have been deleted.</p>
      <Button asChild className="mt-6 self-start"><Link href="/workspaces">Go to your workspaces</Link></Button>
    </main>
  );
}
