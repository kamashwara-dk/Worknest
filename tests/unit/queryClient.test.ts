import { QueryObserver } from '@tanstack/react-query';
import { AppQueryClient } from '@/lib/trpc/queryClient';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A server whose answers are fixed when the request starts, and arrive 20 ms later. */
function setUp() {
  let saved = 'before';
  const client = new AppQueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } });
  const queryFn = jest.fn(async () => { const answer = saved; await wait(20); return answer; });
  const open = () => new QueryObserver(client, { queryKey: ['list'], queryFn }).subscribe(() => {});
  return { client, queryFn, open, save: () => { saved = 'after'; void client.invalidateQueries({ queryKey: ['list'] }); } };
}

it('shows a change saved during the first load', async () => {
  const { client, open, save } = setUp();
  const close = open();
  save();
  await wait(100);
  expect(client.getQueryData(['list'])).toBe('after');
  close();
  client.clear();
});

it('refetches on return when a change was saved after leaving', async () => {
  const { client, open, save } = setUp();
  open()();
  save();
  await wait(50);
  const close = open();
  await wait(50);
  expect(client.getQueryData(['list'])).toBe('after');
  close();
  client.clear();
});

it('fetches once more, and no further, when nothing is loading', async () => {
  const { client, queryFn, open, save } = setUp();
  const close = open();
  await wait(50);
  save();
  await wait(100);
  expect(client.getQueryData(['list'])).toBe('after');
  expect(queryFn).toHaveBeenCalledTimes(2);
  close();
  client.clear();
});
