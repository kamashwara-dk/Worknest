import { z } from 'zod';
import { createTRPCRouter, workspaceProcedure, workspaceManagerProcedure } from '../trpc';
import { subDays } from 'date-fns';

const range = z.object({ days: z.number().int().min(1).max(365).default(30) }).optional();
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

export const analyticsRouter = createTRPCRouter({
  overview: workspaceProcedure
    .input(range)
    .query(async ({ ctx, input }) => {
      const days = input?.days ?? 30;
      const startDate = subDays(new Date(), days);

      const [totalTasks, completedTasks, openTasks, activeMembersCount, pendingLeaves] =
        await Promise.all([
          ctx.prisma.task.count({
            where: { workspaceId: ctx.workspaceId, createdAt: { gte: startDate } },
          }),
          ctx.prisma.task.count({
            // Same population as totalTasks, so the rate can never pass 100%.
            where: { workspaceId: ctx.workspaceId, status: 'DONE', createdAt: { gte: startDate } },
          }),
          ctx.prisma.task.count({
            where: { workspaceId: ctx.workspaceId, status: { not: 'DONE' } },
          }),
          ctx.prisma.membership.count({
            where: { workspaceId: ctx.workspaceId },
          }),
          ctx.prisma.leaveRequest.count({
            where: { workspaceId: ctx.workspaceId, status: 'PENDING' },
          }),
        ]);

      const completionRate =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return { totalTasks, completedTasks, openTasks, completionRate, activeMembersCount, pendingLeaves };
    }),

  taskTrend: workspaceProcedure
    .input(range)
    .query(async ({ ctx, input }) => {
      const days = input?.days ?? 30;
      const startDate = subDays(new Date(), days);
      const today = new Date();
      const dateRange = Array.from({ length: days + 1 }, (_, i) => subDays(today, days - i));

      const [created, completed] = await Promise.all([
        ctx.prisma.task.groupBy({
          by: ['createdAt'],
          where: { workspaceId: ctx.workspaceId, createdAt: { gte: startDate } },
          _count: true,
        }),
        ctx.prisma.task.groupBy({
          by: ['updatedAt'],
          where: { workspaceId: ctx.workspaceId, status: 'DONE', updatedAt: { gte: startDate } },
          _count: true,
        }),
      ]);

      const createdMap = new Map<string, number>();
      const completedMap = new Map<string, number>();

      created.forEach((item) => {
        const key = dayKey(item.createdAt);
        createdMap.set(key, (createdMap.get(key) ?? 0) + item._count);
      });
      completed.forEach((item) => {
        const key = dayKey(item.updatedAt);
        completedMap.set(key, (completedMap.get(key) ?? 0) + item._count);
      });

      return dateRange.map((date) => {
        const key = dayKey(date);
        return { date: key, created: createdMap.get(key) ?? 0, completed: completedMap.get(key) ?? 0 };
      });
    }),

  tasksByPriority: workspaceProcedure.query(async ({ ctx }) => {
    const result = await ctx.prisma.task.groupBy({
      by: ['priority'],
      where: { workspaceId: ctx.workspaceId },
      _count: true,
    });
    return result.map((item) => ({ priority: item.priority, count: item._count }));
  }),

  // Leave types are sensitive in small teams, so only managers see the breakdown.
  leavesByType: workspaceManagerProcedure.query(async ({ ctx }) => {
    const result = await ctx.prisma.leaveRequest.groupBy({
      by: ['type'],
      where: { workspaceId: ctx.workspaceId, status: 'APPROVED' },
      _count: true,
    });
    return result.map((item) => ({ type: item.type, count: item._count }));
  }),

  teamActivity: workspaceProcedure
    .input(range)
    .query(async ({ ctx, input }) => {
      const days = input?.days ?? 30;
      const startDate = subDays(new Date(), days);

      const tasks = await ctx.prisma.task.findMany({
        where: { workspaceId: ctx.workspaceId, updatedAt: { gte: startDate } },
        select: { updatedAt: true },
      });

      // The client buckets these by day and hour in the viewer's own timezone.
      return tasks.map((task) => task.updatedAt);
    }),
});
