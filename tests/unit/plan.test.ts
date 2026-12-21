import { createWorld } from './world';

jest.mock('@/lib/prisma', () => ({ prisma: {} }));
jest.mock('@/lib/redis', () => ({ ratelimit: null }));
jest.mock('@/lib/resend', () => ({
  sendInvitationEmail: jest.fn(), sendLeaveApprovalEmail: jest.fn(), sendWelcomeEmail: jest.fn(),
}));

let world: ReturnType<typeof createWorld>;
beforeEach(() => { world = createWorld(); });
const code = (c: string) => expect.objectContaining({ code: c });
const week = () => ({ from: world.day('2026-03-09'), to: world.day('2026-03-15') });

it('shows who is away without saying why', async () => {
  const { people, tasks, absences } = await world.as('member').plan.workload(week());
  expect(people).toHaveLength(5);
  expect(tasks.map((t) => t.id)).toEqual(['t-red']);
  expect(absences.map((a) => a.userId)).toEqual(['other']);
  expect(JSON.stringify(absences)).not.toMatch(/private reason|SICK/);
});

it('never shows another workspace', async () => {
  const seen = await world.as('eve', 'blue').plan.workload(week());
  expect(seen.people.map((p) => p.id)).toEqual(['eve']);
  expect(seen.tasks).toEqual([]);
  expect((await world.as('eve', 'blue').plan.clashes({ ...week(), userId: 'member' })).tasks).toEqual([]);
});

it('finds clashing tasks and puts people who are away last', async () => {
  const { tasks, people } = await world.as('member').plan.clashes(week());
  expect(tasks.map((t) => t.id)).toEqual(['t-red']);
  expect(people.at(-1)).toMatchObject({ id: 'other', away: true });
  expect(people.some((p) => p.id === 'member')).toBe(false);
});

it('hands tasks over and tells the new person once', async () => {
  world.table('task').push({ ...world.table('task')[0], id: 't-2', title: 'Second' });
  await world.as('member').plan.handOver({ moves: [{ taskId: 't-red', assigneeId: 'admin' }, { taskId: 't-2', assigneeId: 'admin' }] });
  expect(world.table('task').map((t) => t.assigneeId)).toEqual(['admin', 'admin']);
  expect(world.table('notification')).toEqual([expect.objectContaining({ userId: 'admin', title: '2 tasks were handed to you' })]);
});

it('refuses tasks and people from another workspace, and moves nothing', async () => {
  const move = (taskId: string, assigneeId: string) => ({ moves: [{ taskId, assigneeId }] });
  await expect(world.as('eve', 'blue').plan.handOver(move('t-red', 'eve'))).rejects.toEqual(code('NOT_FOUND'));
  await expect(world.as('member').plan.handOver(move('t-red', 'eve'))).rejects.toEqual(code('BAD_REQUEST'));
  expect(world.table('task')[0].assigneeId).toBe('member');
});

it('sums up time away, without private channels', async () => {
  const at = new Date('2026-03-12T15:00:00Z');
  world.table('message').push(
    { id: 'm1', channelId: 'c-red', senderId: 'owner', content: 'x', createdAt: at },
    { id: 'm2', channelId: 'c-private', senderId: 'owner', content: 'x', createdAt: at },
  );
  world.table('task').push({ id: 't-new', title: 'New', status: 'TODO', workspaceId: 'red', creatorId: 'owner', assigneeId: 'other', createdAt: at });
  const summary = await world.as('other').plan.catchUp({ today: world.day('2026-03-13') });
  expect(summary).toMatchObject({ messages: 1, assigned: [{ id: 't-new' }], finished: [] });
  expect(await world.as('other').plan.catchUp({ today: world.day('2026-03-12') })).toBeNull(); // still away
  expect(await world.as('other').plan.catchUp({ today: world.day('2026-03-30') })).toBeNull();
});
