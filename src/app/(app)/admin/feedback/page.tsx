'use client';

import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { formatRelativeTime } from '@/lib/utils';

export default function AdminFeedbackPage() {
  const utils = trpc.useUtils();
  const feedback = trpc.feedback.list.useInfiniteQuery(
    { limit: 50 },
    { getNextPageParam: (page) => page.nextCursor, retry: false }
  );
  const remove = trpc.feedback.delete.useMutation({
    onSuccess: () => { toast.success('Feedback deleted'); void utils.feedback.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const items = feedback.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <PageHeader title="Feedback" description="Sent by people using WorkNest." />
      {feedback.isLoading ? (
        <SkeletonList />
      ) : feedback.error?.data?.code === 'FORBIDDEN' ? (
        <EmptyState title="This page is for WorkNest administrators">Your account doesn’t have access to it.</EmptyState>
      ) : feedback.isError ? (
        <ErrorState onRetry={() => void feedback.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No feedback yet">Messages sent from the account menu will appear here.</EmptyState>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {items.map((item) => (
            <li key={item.id} className="flex gap-3 py-4">
              <Avatar name={item.user.name} src={item.user.avatar} size="md" />
              <div className="min-w-0 flex-1">
                <p className="max-w-prose break-words whitespace-pre-wrap">{item.message}</p>
                <p className="mt-1 text-sm break-words text-ink-soft">
                  {item.user.name} ({item.user.email}), {formatRelativeTime(item.createdAt)}
                </p>
              </div>
              <Button
                size="sm"
                variant="quiet"
                loading={remove.isPending && remove.variables?.id === item.id}
                onClick={() => remove.mutate({ id: item.id })}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
      {feedback.hasNextPage && (
        <Button variant="secondary" className="mt-4" loading={feedback.isFetchingNextPage} onClick={() => void feedback.fetchNextPage()}>
          Show more
        </Button>
      )}
    </>
  );
}
