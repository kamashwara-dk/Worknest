import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, workspaceProcedure } from '../trpc';
import { isManagerRole } from '@/lib/utils';

const person = { id: true, name: true, avatar: true } as const;
const range = z.object({ from: z.date(), to: z.date() });
const DAY_MS = 86_400_000;

/** Reads tasks and approved leave side by side: who has what due, and who is away. */
export const planRouter = createTRPCRouter({
  /** Open tasks and absences for everyone in a date range. Never the type of leave or its reason. */
  workload: workspaceProcedure.input(range).query(async ({ ctx, input }) => {
    const { workspaceId } = ctx;
    const [members, tasks, absences] = await Promise.all([
      ctx.prisma.membership.findMany({ where: { workspaceId }, select: { user: { select: person } } }),
      ctx.prisma.task.findMany({
        where: { workspaceId, status: { not: 'DONE' }, dueDate: { gte: input.from, lte: input.to } },
        select: { id: true, title: true, dueDate: true, priority: true, assigneeId: true },
        orderBy: { dueDate: 'asc' },
        take: 500,
      }),
      ctx.prisma.leaveRequest.findMany({
        where: { workspaceId, status: 'APPROVED', startDate: { lte: input.to }, endDate: { gte: input.from } },
        select: { id: true, userId: true, startDate: true, endDate: true },
      }),
    ]);
    const people = members.map((m) => m.user).sort((a, b) => a.name.localeCompare(b.name));
    return { people, tasks, absences };
  }),

  /** What one person has due in a range, and who could take it: least busy first, people away last. */
  clashes: workspaceProcedure
    .input(range.extend({ userId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const { workspaceId } = ctx;
      const userId = input.userId ?? ctx.dbUser.id;
      const [members, due, absences] = await Promise.all([
        ctx.prisma.membership.findMany({
          where: { workspaceId, userId: { not: userId } },
          select: { user: { select: person } },
        }),
        ctx.prisma.task.findMany({
          where: { workspaceId, status: { not: 'DONE' }, dueDate: { gte: input.from, lte: input.to } },
          select: { id: true, title: true, dueDate: true, priority: true, assigneeId: true },
          orderBy: { dueDate: 'asc' },
        }),
        ctx.prisma.leaveRequest.findMany({
          where: { workspaceId, status: 'APPROVED', startDate: { lte: input.to }, endDate: { gte: input.from } },
          select: { userId: true },
        }),
      ]);
      const people = members
        .map(({ user }) => ({
          ...user,
          due: due.filter((t) => t.assigneeId === user.id).length,
          away: absences.some((a) => a.userId === user.id),
        }))
        .sort((a, b) => Number(a.away) - Number(b.away) || a.due - b.due || a.name.localeCompare(b.name));
      return { tasks: due.filter((t) => t.assigneeId === userId), people };
    }),

  /** Gives several tasks to new people at once. Each person gets one notification, not one per task. */
  handOver: workspaceProcedure
    .input(z.object({
      moves: z.array(z.object({ taskId: z.string(), assigneeId: z.string() })).min(1).max(100),
    }))
    .mutation(async ({ ctx, input }) => {
      const { workspaceId } = ctx;
      const taskIds = [...new Set(input.moves.map((m) => m.taskId))];
      const receivers = [...new Set(input.moves.map((m) => m.assigneeId))];
      if (taskIds.length !== input.moves.length) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Each task can go to one person' });
      }
      const [tasks, members] = await Promise.all([
        ctx.prisma.task.findMany({ where: { workspaceId, id: { in: taskIds } }, select: { id: true, title: true } }),
        ctx.prisma.membership.findMany({ where: { workspaceId, userId: { in: receivers } }, select: { userId: true } }),
      ]);
      if (tasks.length !== taskIds.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });
      if (members.length !== receivers.length) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That person is not in this workspace' });
      }

      await ctx.prisma.$transaction(
        receivers.map((assigneeId) =>
          ctx.prisma.task.updateMany({
            where: { workspaceId, id: { in: input.moves.filter((m) => m.assigneeId === assigneeId).map((m) => m.taskId) } },
            data: { assigneeId },
          }))
      );

      const base = `/w/${ctx.dbMembership.workspace.slug}/tasks`;
      await ctx.prisma.notification.createMany({
        data: receivers.filter((id) => id !== ctx.dbUser.id).map((userId) => {
          const mine = input.moves.filter((m) => m.assigneeId === userId);
          const first = tasks.find((t) => t.id === mine[0].taskId)!;
          return {
            workspaceId,
            userId,
            title: mine.length === 1 ? 'A task was handed to you' : `${mine.length} tasks were handed to you`,
            body: `${ctx.dbUser.name} gave you “${first.title}”${mine.length > 1 ? ` and ${mine.length - 1} more` : ''}`,
            type: 'TASK_ASSIGNED',
            link: mine.length === 1 ? `${base}?task=${first.id}` : base,
          };
        }),
      });
      return { moved: taskIds.length };
    }),

  /** What happened while the caller was away, for a week after they return. Null when there is nothing to catch up on. */
  catchUp: workspaceProcedure.input(z.object({ today: z.date() })).query(async ({ ctx, input }) => {
    const { workspaceId } = ctx;
    const userId = ctx.dbUser.id;
    const leave = await ctx.prisma.leaveRequest.findFirst({
      where: {
        workspaceId, userId, status: 'APPROVED',
        endDate: { lt: input.today, gte: new Date(input.today.getTime() - 7 * DAY_MS) },
      },
      orderBy: { endDate: 'desc' },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!leave) return null;

    // The last day away counts in full.
    const during = { gte: leave.startDate, lt: new Date(leave.endDate.getTime() + DAY_MS) };
    const [finished, assigned, announcements, messages] = await Promise.all([
      ctx.prisma.task.findMany({
        where: { workspaceId, status: 'DONE', updatedAt: during },
        select: { id: true, title: true },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
      ctx.prisma.task.findMany({
        where: { workspaceId, assigneeId: userId, creatorId: { not: userId }, status: { not: 'DONE' }, createdAt: during },
        select: { id: true, title: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      ctx.prisma.announcement.findMany({
        where: { workspaceId, createdAt: during },
        select: { id: true, title: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      ctx.prisma.message.count({
        where: {
          senderId: { not: userId },
          createdAt: during,
          channel: { workspaceId, ...(!isManagerRole(ctx.dbMembership.role) && { isPrivate: false }) },
        },
      }),
    ]);
    if (finished.length + assigned.length + announcements.length + messages === 0) return null;
    return { leave, finished, assigned, announcements, messages };
  }),
});
