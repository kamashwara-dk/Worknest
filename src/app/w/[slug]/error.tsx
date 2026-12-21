'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui/Page';

export default function ErrorPage({
  error, unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return <ErrorState message="Something on this page stopped working. Try again, or reload it." onRetry={unstable_retry} />;
}
