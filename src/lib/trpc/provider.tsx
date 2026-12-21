'use client';

import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { AppQueryClient } from './queryClient';
import { httpBatchLink, loggerLink } from '@trpc/client';
import { useEffect, useState } from 'react';
import superjson from 'superjson';
import { trpc } from './client';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useChatStore } from '@/store/useChatStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { createClient } from '@/lib/supabase/client';

function getBaseUrl() {
  if (typeof window !== 'undefined') return '';
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

/**
 * Query keys do not include the workspace, so cached answers belong to whichever
 * workspace and user were active. Drop them the moment either changes.
 */
function useScopedCache(queryClient: QueryClient) {
  useEffect(() => {
    const reset = () => {
      useChatStore.getState().reset();
      useNotificationStore.getState().reset();
      void queryClient.cancelQueries();
      queryClient.removeQueries({ type: 'inactive' });
      void queryClient.resetQueries({ type: 'active' });
    };

    const unsubscribeWorkspace = useWorkspaceStore.subscribe((state, previous) => {
      if (previous.workspaceId && state.workspaceId !== previous.workspaceId) reset();
    });

    let userId: string | null | undefined;
    const { data } = createClient().auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (userId !== undefined && userId !== next) {
        if (userId) useWorkspaceStore.getState().clearWorkspace();
        reset();
      }
      userId = next;
    });

    return () => {
      unsubscribeWorkspace();
      data.subscription.unsubscribe();
    };
  }, [queryClient]);
}

export function TRPCProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new AppQueryClient({ defaultOptions: { queries: { staleTime: 60 * 1000, retry: 1 } } })
  );

  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        loggerLink({
          enabled: (opts) =>
            process.env.NODE_ENV === 'development' && opts.direction === 'down' && opts.result instanceof Error,
        }),
        httpBatchLink({
          url: `${getBaseUrl()}/api/trpc`,
          transformer: superjson,
          headers() {
            // The server scopes every query to this workspace after checking membership.
            const workspaceId = useWorkspaceStore.getState().workspaceId;
            return workspaceId ? { 'x-workspace-id': workspaceId } : {};
          },
        }),
      ],
    })
  );

  useScopedCache(queryClient);

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  );
}
