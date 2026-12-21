import { createWorld } from './world';

jest.mock('@/lib/prisma', () => ({ prisma: {} }));
jest.mock('@/lib/redis', () => ({ ratelimit: null }));
jest.mock('@/lib/resend', () => ({
  sendInvitationEmail: jest.fn(), sendLeaveApprovalEmail: jest.fn(), sendWelcomeEmail: jest.fn(),
}));

let world: ReturnType<typeof createWorld>;
beforeEach(() => { world = createWorld(); });

const code = (c: string) => expect.objectContaining({ code: c });

describe('access to a workspace', () => {
  it('refuses signed-out callers', async () => {
    await expect(world.as(null).tasks.list()).rejects.toEqual(code('UNAUTHORIZED'));
  });

  it('refuses people who are not members', async () => {
    await expect(world.as('eve', 'red').tasks.list()).rejects.toEqual(code('FORBIDDEN'));
  });
});

describe('tasks', () => {
  it('cannot be moved, edited, read or deleted from another workspace', async () => {
    const eve = world.as('eve', 'blue');
    await expect(eve.tasks.updateStatus({ id: 't-red', status: 'DONE' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(eve.tasks.update({ id: 't-red', title: 'Mine' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(eve.tasks.byId({ id: 't-red' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(eve.tasks.delete({ id: 't-red' })).rejects.toEqual(code('NOT_FOUND'));
    expect(world.table('task')[0]).toMatchObject({ title: 'Red task', status: 'TODO' });
  });

  it('can only be assigned to members', async () => {
    const member = world.as('member');
    await expect(member.tasks.create({ title: 'x', assigneeId: 'eve' })).rejects.toEqual(code('BAD_REQUEST'));
    await expect(member.tasks.update({ id: 't-red', assigneeId: 'eve' })).rejects.toEqual(code('BAD_REQUEST'));
  });

  it('tell the new assignee, with a link that opens the task', async () => {
    const task = await world.as('owner').tasks.create({ title: 'Call the bank', assigneeId: 'member' });
    expect(world.table('notification')).toEqual([
      expect.objectContaining({ userId: 'member', link: `/w/red/tasks?task=${task.id}` }),
    ]);
  });

  it('keep fields an update does not mention, and clear those set to null', async () => {
    await world.as('member').tasks.update({ id: 't-red', dueDate: null });
    expect(world.table('task')[0]).toMatchObject({
      dueDate: null, title: 'Red task', assigneeId: 'member', priority: 'LOW', status: 'TODO',
    });
  });

  it('never carry private user fields', async () => {
    const { tasks } = await world.as('member').tasks.list();
    expect(tasks[0].assignee).toMatchObject({ name: 'member' });
    expect(JSON.stringify(tasks)).not.toMatch(/supabaseId|phone/);
  });
});

describe('chat', () => {
  it('refuses channels of another workspace', async () => {
    const eve = world.as('eve', 'blue');
    await expect(eve.chat.messages.send({ channelId: 'c-red', content: 'hi' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(eve.chat.messages.list({ channelId: 'c-red' })).rejects.toEqual(code('NOT_FOUND'));
    expect(world.table('message')).toHaveLength(1);
  });

  it('hides private channels from members and shows them to managers', async () => {
    expect((await world.as('member').chat.channels.list()).map((c) => c.id)).toEqual(['c-red']);
    await expect(world.as('member').chat.messages.list({ channelId: 'c-private' })).rejects.toEqual(code('NOT_FOUND'));
    expect((await world.as('manager').chat.channels.list()).map((c) => c.id)).toEqual(['c-red', 'c-private']);
  });

  it('keeps direct messages between the two people in them', async () => {
    const other = world.as('other');
    await expect(other.chat.dm.messages({ conversationId: 'dm' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(other.chat.dm.send({ conversationId: 'dm', content: 'hi' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('member').chat.dm.send({ conversationId: 'dm', content: 'hi' })).resolves.toMatchObject({ content: 'hi' });
  });

  it('only lets the sender edit a message', async () => {
    await expect(world.as('owner').chat.messages.edit({ id: 'msg', content: 'changed' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(world.as('member').chat.messages.edit({ id: 'msg', content: 'changed' })).resolves.toMatchObject({ content: 'changed' });
  });

  it('lets managers create channels, once per name', async () => {
    await expect(world.as('member').chat.channels.create({ name: 'news' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('manager').chat.channels.create({ name: 'news' })).resolves.toMatchObject({ workspaceId: 'red' });
    await expect(world.as('manager').chat.channels.create({ name: 'news' })).rejects.toEqual(code('CONFLICT'));
  });
});

describe('leave', () => {
  it('shows members only their own requests, whatever they ask for', async () => {
    const rows = await world.as('member').leaves.list({ all: true, userId: 'other' });
    expect(rows.map((r) => r.id)).toEqual(['l-pending']);
  });

  it.each(['manager', 'admin', 'owner'])('lets the %s see and approve requests', async (who) => {
    expect(await world.as(who).leaves.list({ all: true })).toHaveLength(2);
    await world.as(who).leaves.approve({ id: 'l-pending' });
    expect(world.table('leaveRequest')[0].status).toBe('APPROVED');
  });

  it('does not let members approve', async () => {
    await expect(world.as('member').leaves.approve({ id: 'l-pending' })).rejects.toEqual(code('FORBIDDEN'));
  });

  it('decides a request only once', async () => {
    await expect(world.as('manager').leaves.reject({ id: 'l-approved', comments: 'no' })).rejects.toThrow();
    expect(world.table('leaveRequest')[1].status).toBe('APPROVED');
  });

  it('shares names and dates in the calendar, never type or reason', async () => {
    const rows = await world.as('member').leaves.calendar({ from: world.day('2026-03-09'), to: world.day('2026-03-15') });
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(['endDate', 'id', 'startDate', 'user']);
    expect(Object.keys(rows[0].user).sort()).toEqual(['avatar', 'id', 'name']);
  });

  it('refuses an end date before the start date', async () => {
    await expect(world.as('member').leaves.request({
      type: 'CASUAL', startDate: world.day('2026-03-10'), endDate: world.day('2026-03-09'), reason: 'long enough reason',
    })).rejects.toEqual(code('BAD_REQUEST'));
  });
});

describe('documents', () => {
  it('are private until shared, and only the author can change them', async () => {
    const other = world.as('other');
    await expect(other.documents.byId({ id: 'd-private' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(other.documents.byId({ id: 'd-shared' })).resolves.toMatchObject({ title: 'Shared' });
    await expect(other.documents.update({ id: 'd-shared', content: 'x' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('eve', 'blue').documents.byId({ id: 'd-shared' })).rejects.toEqual(code('NOT_FOUND'));
  });

  it('are listed without their text', async () => {
    const docs = await world.as('other').documents.list();
    expect(docs.map((d) => d.id)).toEqual(['d-shared']);
    expect(docs[0]).not.toHaveProperty('content');
  });
});

describe('members and invitations', () => {
  it('let admins change roles, but never the owner’s', async () => {
    const admin = world.as('admin').workspaces.members;
    await expect(world.as('manager').workspaces.members.updateRole({ userId: 'member', role: 'ADMIN' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(admin.updateRole({ userId: 'owner', role: 'MEMBER' })).rejects.toEqual(code('BAD_REQUEST'));
    await expect(admin.remove({ userId: 'owner' })).rejects.toEqual(code('BAD_REQUEST'));
    await admin.updateRole({ userId: 'member', role: 'MANAGER' });
    expect(world.table('membership').find((m) => m.userId === 'member')?.role).toBe('MANAGER');
  });

  it('accept an email invitation only from the invited address', async () => {
    await expect(world.as('member').invitations.send({ email: 'a@example.test' })).rejects.toEqual(code('FORBIDDEN'));
    const invitation = await world.as('manager').invitations.send({ email: 'EVE@example.test' });
    expect(invitation.email).toBe('eve@example.test');
    // The database fills these in by default.
    Object.assign(world.table('invitation')[0], { status: 'PENDING', token: 'mail' });
    await expect(world.as('root', null).invitations.accept({ token: 'mail' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('eve', 'blue').invitations.accept({ token: 'mail' })).resolves.toMatchObject({ workspace: { slug: 'red' } });
  });

  it('show the join code to the owner only', async () => {
    await expect(world.as('admin').workspaces.getJoinCode()).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('owner').workspaces.getJoinCode()).resolves.toMatchObject({ joinCode: 'REDCODE1' });
    expect(JSON.stringify(await world.as('member').workspaces.list())).not.toContain('REDCODE1');
    expect(JSON.stringify(await world.as('member').workspaces.bySlug({ slug: 'red' }))).not.toContain('REDCODE1');
  });

  it('stop an invite link at its limit', async () => {
    world.table('workspaceInviteLink').push({
      id: 'link', token: 'tok', workspaceId: 'red', createdById: 'owner', isActive: true, maxUses: 1, useCount: 0, expiresAt: null,
    });
    await world.as('eve', null).workspaces.inviteLinks.accept({ token: 'tok' });
    await expect(world.as('root', null).workspaces.inviteLinks.accept({ token: 'tok' })).rejects.toEqual(code('FORBIDDEN'));
    expect(world.table('membership').filter((m) => m.workspaceId === 'red')).toHaveLength(6);
  });
});

describe('managers and administrators', () => {
  it('are the only ones who post announcements or see leave statistics', async () => {
    await expect(world.as('member').announcements.create({ title: 'x', body: 'y' })).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('member').analytics.leavesByType()).rejects.toEqual(code('FORBIDDEN'));
  });

  it('keep feedback to super admins', async () => {
    await expect(world.as('owner').feedback.list()).rejects.toEqual(code('FORBIDDEN'));
    await expect(world.as('root', null).feedback.list()).resolves.toMatchObject({ items: [] });
  });
});

it('rejects profile links that could run scripts', async () => {
  await expect(world.as('member').users.updateProfile({ websiteUrl: 'javascript:alert(1)' })).rejects.toEqual(code('BAD_REQUEST'));
});

it('keeps search inside the workspace and out of private documents', async () => {
  expect((await world.as('other').search.all({ q: 'private' })).documents).toEqual([]);
  expect((await world.as('member').search.all({ q: 'private' })).documents).toHaveLength(1);
  expect((await world.as('eve', 'blue').search.all({ q: 'red' })).tasks).toEqual([]);
  expect((await world.as('member').search.all({ q: 'red' })).tasks).toHaveLength(1);
});
