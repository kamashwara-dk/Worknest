/* eslint-disable @typescript-eslint/no-explicit-any */
import { appRouter } from '@/server/routers/_app';
import { createFakeDb } from './fakeDb';

const day = (d: string) => new Date(`${d}T00:00:00.000Z`);

const user = (id: string, extra = {}) => ({
  id, name: id, email: `${id}@example.test`, supabaseId: `sb-${id}`, avatar: null,
  designation: null, department: null, phone: '555', isSuperAdmin: false, ...extra,
});
const member = (userId: string, workspaceId: string, role: string) => ({
  id: `m-${userId}-${workspaceId}`, userId, workspaceId, role, joinedAt: day('2026-01-01'),
});
const leave = (id: string, userId: string, status: string, from: string, to: string) => ({
  id, workspaceId: 'red', userId, type: 'SICK', reason: 'private reason', status, startDate: day(from), endDate: day(to),
});
const doc = (id: string, title: string, isPublic: boolean) => ({
  id, title, content: '<p>text</p>', isPublic, authorId: 'member', workspaceId: 'red', version: 1,
});

/** Two workspaces. `red` has every role; `eve` belongs only to `blue`; `root` to neither. */
export function createWorld() {
  const fake = createFakeDb({
    user: [
      user('owner'), user('admin'), user('manager'), user('member'), user('other'), user('eve'),
      user('root', { isSuperAdmin: true }),
    ],
    workspace: [
      { id: 'red', name: 'Red', slug: 'red', ownerId: 'owner', joinCode: 'REDCODE1', joinCodeEnabled: true, logoUrl: null },
      { id: 'blue', name: 'Blue', slug: 'blue', ownerId: 'eve', joinCode: 'BLUECODE', joinCodeEnabled: false, logoUrl: null },
    ],
    membership: [
      member('owner', 'red', 'OWNER'), member('admin', 'red', 'ADMIN'), member('manager', 'red', 'MANAGER'),
      member('member', 'red', 'MEMBER'), member('other', 'red', 'MEMBER'), member('eve', 'blue', 'OWNER'),
    ],
    task: [{
      id: 't-red', title: 'Red task', description: null, status: 'TODO', priority: 'LOW', workspaceId: 'red',
      creatorId: 'owner', assigneeId: 'member', dueDate: day('2026-03-10'), tags: [],
    }],
    channel: [
      { id: 'c-red', name: 'general', workspaceId: 'red', isPrivate: false },
      { id: 'c-private', name: 'leads', workspaceId: 'red', isPrivate: true },
    ],
    conversation: [{ id: 'dm', workspaceId: 'red', memberOneId: 'manager', memberTwoId: 'member' }],
    message: [{
      id: 'msg', channelId: 'c-red', conversationId: null, senderId: 'member', content: 'hello', createdAt: day('2026-03-01'),
    }],
    leaveRequest: [
      leave('l-pending', 'member', 'PENDING', '2026-03-09', '2026-03-10'),
      leave('l-approved', 'other', 'APPROVED', '2026-03-11', '2026-03-12'),
    ],
    document: [doc('d-private', 'Private', false), doc('d-shared', 'Shared', true)],
  });

  /** Calls the API as someone, applying the same membership lookup as createContext. */
  const as = (userId: string | null, workspaceId: string | null = 'red') => {
    const dbUser = fake.table('user').find((u) => u.id === userId) ?? null;
    const membership = fake.table('membership').find((m) => m.userId === userId && m.workspaceId === workspaceId);
    const workspace = fake.table('workspace').find((w) => w.id === workspaceId);
    return appRouter.createCaller({
      user: dbUser && { id: dbUser.supabaseId, email: dbUser.email },
      dbUser,
      dbMembership: membership ? { ...membership, workspace: { slug: workspace!.slug, name: workspace!.name } } : null,
      workspaceId: membership ? workspaceId : null,
      prisma: fake.db,
    } as any);
  };

  return { as, table: fake.table, day };
}
