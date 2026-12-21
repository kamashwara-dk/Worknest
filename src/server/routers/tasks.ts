import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, workspaceProcedure } from '../trpc';
import { publicUser } from '../selects';
import type { Context } from '../context';

const status = z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
const priority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
const tags = z.array(z.string().trim().min(1).max(40)).max(20);
const withPeople = { assignee: { select: publicUser }, creator: { select: publicUser } };

const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(10_000).nullish(),
  status: status.default('TODO'),
  priority: priority.default('MEDIUM'),
  dueDate: z.date().nullish(),
  assigneeId: z.string().nullish(),
  tags: tags.default([]),
});

// Built without defaults: a partial update must never reset fields it does not mention.
const taskUpdateSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10_000).nullish(),
  status: status.optional(),
  priority: priority.optional(),
  dueDate: z.date().nullish(),
  assigneeId: z.string().nullish(),
  tags: tags.optional(),
});

type WorkspaceCtx = {
  prisma: Context['prisma'];
  workspaceId: string;
  dbUser: { id: string; name: string };
  dbMembership: { workspace: { slug: string } };
};

async function assertAssignable(ctx: WorkspaceCtx, userId: string) {
  const membership = await ctx.prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId: ctx.workspaceId } },
    select: { id: true },
  });
  if (!membership) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'That person is not in this workspace' });
  }
}

async function notifyAssignee(ctx: WorkspaceCtx, userId: string, task: { id: string; title: string }) {
  if (userId === ctx.dbUser.id) return;
  await ctx.prisma.notification.create({
    data: {
      workspaceId: ctx.workspaceId,
      userId,
      title: 'New task assigned',
      body: `${ctx.dbUser.name} assigned you "${task.title}"`,
      type: 'TASK_ASSIGNED',
      link: `/w/${ctx.dbMembership.workspace.slug}/tasks?task=${task.id}`,
    },
  });
}

export const tasksRouter = createTRPCRouter({
  list: workspaceProcedure
    .input(
      z.object({
        status: status.optional(),
        priority: priority.optional(),
        assigneeId: z.string().optional(),
        search: z.string().max(200).optional(),
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(200).default(50),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const where = {
        workspaceId: ctx.workspaceId,
        ...(input?.status && { status: input.status }),
        ...(input?.priority && { priority: input.priority }),
        ...(input?.assigneeId && { assigneeId: input.assigneeId }),
        ...(input?.search && {
          OR: [
            { title: { contains: input.search, mode: 'insensitive' as const } },
            { description: { contains: input.search, mode: 'insensitive' as const } },
          ],
        }),
      };

      const [tasks, total] = await Promise.all([
        ctx.prisma.task.findMany({
          where,
          include: withPeople,
          orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
          skip: ((input?.page ?? 1) - 1) * (input?.limit ?? 50),
          take: input?.limit ?? 50,
        }),
        ctx.prisma.task.count({ where }),
      ]);

      return { tasks, total };
    }),

  /** Open tasks due inside a date range, for the week strip. */
  due: workspaceProcedure
    .input(z.object({ from: z.date(), to: z.date() }))
    .query(({ ctx, input }) =>
      ctx.prisma.task.findMany({
        where: {
          workspaceId: ctx.workspaceId,
          status: { not: 'DONE' },
          dueDate: { gte: input.from, lte: input.to },
        },
        select: { id: true, title: true, dueDate: true, priority: true, assignee: { select: { name: true, avatar: true } } },
        orderBy: { dueDate: 'asc' },
        take: 200,
      })
    ),

  /** The caller's own open tasks, soonest due first. */
  mine: workspaceProcedure.query(({ ctx }) =>
    ctx.prisma.task.findMany({
      where: { workspaceId: ctx.workspaceId, assigneeId: ctx.dbUser.id, status: { not: 'DONE' } },
      include: withPeople,
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 8,
    })
  ),

  byId: workspaceProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const task = await ctx.prisma.task.findFirst({
        where: { id: input.id, workspaceId: ctx.workspaceId },
        include: withPeople,
      });
      if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });
      return task;
    }),

  create: workspaceProcedure
    .input(taskCreateSchema)
    .mutation(async ({ ctx, input }) => {
      if (input.assigneeId) await assertAssignable(ctx, input.assigneeId);
      const task = await ctx.prisma.task.create({
        data: { ...input, workspaceId: ctx.workspaceId, creatorId: ctx.dbUser.id },
        include: withPeople,
      });
      if (input.assigneeId) await notifyAssignee(ctx, input.assigneeId, task);
      return task;
    }),

  update: workspaceProcedure
    .input(taskUpdateSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const existing = await ctx.prisma.task.findFirst({
        where: { id, workspaceId: ctx.workspaceId },
      });
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });

      const newAssignee =
        data.assigneeId && data.assigneeId !== existing.assigneeId ? data.assigneeId : null;
      if (newAssignee) await assertAssignable(ctx, newAssignee);

      const task = await ctx.prisma.task.update({ where: { id }, data, include: withPeople });
      if (newAssignee) await notifyAssignee(ctx, newAssignee, task);
      return task;
    }),

  updateStatus: workspaceProcedure
    .input(z.object({ id: z.string(), status, order: z.number().int().optional() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.task.findFirst({
        where: { id: input.id, workspaceId: ctx.workspaceId },
        select: { id: true },
      });
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });

      return ctx.prisma.task.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          ...(input.order !== undefined && { order: input.order }),
        },
        include: withPeople,
      });
    }),

  delete: workspaceProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.task.findFirst({
        where: { id: input.id, workspaceId: ctx.workspaceId },
      });
      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });

      const isCreator = existing.creatorId === ctx.dbUser.id;
      const isOwner = ctx.dbMembership.role === 'OWNER';
      if (!isCreator && !isOwner) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Only the task creator or workspace owner can delete this task',
        });
      }

      await ctx.prisma.task.delete({ where: { id: input.id } });
      return { success: true };
    }),
});
