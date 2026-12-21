import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

const DIR = path.join(process.cwd(), 'tests', 'e2e', '.auth');
const RUN_FILE = path.join(DIR, 'run.json');
/** Everything a run creates carries this, and clean-up refuses to touch anything that does not. */
const PREFIX = 'wn-e2e-';

export type Who = 'owner' | 'member';
export interface Run {
  slug: string;
  password: string;
  users: Record<Who, { id: string; authId: string; email: string; name: string }>;
}

export const statePath = (who: Who) => path.join(DIR, `${who}.json`);
export const readRun = (): Run => JSON.parse(fs.readFileSync(RUN_FILE, 'utf8'));

function connect() {
  config({ path: '.env.local', quiet: true });
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  return { admin, db: new PrismaClient() };
}

const day = (offset: number) => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset));
};

export async function createRun(): Promise<Run> {
  await deleteRun(); // Left over from a run that was interrupted.
  const { admin, db } = connect();
  const id = `${PREFIX}${Date.now()}`;
  const password = crypto.randomUUID();
  const names: Record<Who, string> = { owner: 'Olive Tester', member: 'Milo Tester' };
  const run: Run = { slug: id, password, users: {} as Run['users'] };
  fs.mkdirSync(DIR, { recursive: true });

  try {
    for (const who of ['owner', 'member'] as const) {
      const email = `${id}-${who}@example.com`;
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { name: names[who] },
      });
      if (error) throw error;
      run.users[who] = { id: '', authId: data.user.id, email, name: names[who] };
      // Saved at each step, so clean-up knows about anything a later failure leaves behind.
      fs.writeFileSync(RUN_FILE, JSON.stringify(run));
      const user = await db.user.create({ data: { supabaseId: data.user.id, email, name: names[who] } });
      run.users[who].id = user.id;
      fs.writeFileSync(RUN_FILE, JSON.stringify(run));
    }

    const owner = run.users.owner.id;
    const member = run.users.member.id;
    const workspace = await db.workspace.create({
      data: {
        name: 'E2E test workspace', slug: id, ownerId: owner, joinCode: id,
        memberships: { create: [{ userId: owner, role: 'OWNER' }, { userId: member, role: 'MEMBER' }] },
        channels: { create: [{ name: 'general', description: 'For everyone' }, { name: 'leads', isPrivate: true }] },
        leaveRequests: {
          create: [
            { userId: member, type: 'EARNED', reason: 'A long weekend', status: 'APPROVED', startDate: day(1), endDate: day(2) },
            { userId: owner, type: 'EARNED', reason: 'A short break', status: 'APPROVED', startDate: day(-3), endDate: day(-1) },
          ],
        },
        announcements: {
          create: [
            { title: 'Office closed on Friday', body: 'The lifts are being repaired.', authorId: owner, pinned: true },
            { title: 'New meeting room', body: 'Second floor, by the stairs.', authorId: member, createdAt: day(-2) },
          ],
        },
      },
      include: { channels: true },
    });
    const task = (title: string, extra: object) => ({ title, workspaceId: workspace.id, creatorId: owner, ...extra });
    await db.task.createMany({
      data: [
        task('Send the invoices', { dueDate: day(0), assigneeId: owner, status: 'IN_PROGRESS' as const }),
        task('Fix the checkout error', { dueDate: day(-1), assigneeId: member, priority: 'URGENT' as const, tags: ['website'] }),
        task('Publish the help pages', { dueDate: day(1), assigneeId: member, status: 'IN_REVIEW' as const, priority: 'HIGH' as const }),
        task('Order new chairs', { status: 'DONE' as const }),
      ],
    });
    await db.message.create({
      data: { channelId: workspace.channels.find((c) => c.name === 'general')!.id, senderId: owner, content: 'Morning everyone' },
    });
    await db.document.create({
      data: { title: 'How we handle refunds', content: '<h2>First, check the order</h2><p>Look it up by email.</p>', isPublic: true, authorId: owner, workspaceId: workspace.id },
    });
    return run;
  } catch (error) {
    await deleteRun();
    throw error;
  } finally {
    await db.$disconnect();
  }
}

export async function deleteRun() {
  if (!fs.existsSync(RUN_FILE)) return;
  const run = readRun();
  const { admin, db } = connect();
  const users = Object.values(run.users);
  if (!run.slug.startsWith(PREFIX) || users.some((u) => !u.email.startsWith(PREFIX))) {
    throw new Error('Refusing to delete: these are not test accounts');
  }
  const emails = users.map((u) => u.email);
  // Deleting a workspace also deletes everything inside it.
  await db.workspace.deleteMany({ where: { owner: { email: { in: emails } } } });
  await db.user.deleteMany({ where: { email: { in: emails } } });
  for (const user of users) {
    const { error } = await admin.auth.admin.deleteUser(user.authId);
    if (error) throw error;
  }
  const left = await db.user.count({ where: { email: { startsWith: run.slug } } });
  await db.$disconnect();
  if (left > 0) throw new Error(`${left} test accounts are still in the database`);
  fs.rmSync(DIR, { recursive: true });
}
