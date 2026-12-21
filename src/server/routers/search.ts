import { z } from 'zod';
import { createTRPCRouter, workspaceProcedure } from '../trpc';
import { publicUser } from '../selects';

export const searchRouter = createTRPCRouter({
  all: workspaceProcedure
    .input(z.object({ q: z.string().trim().min(2).max(100) }))
    .query(async ({ ctx, input }) => {
      const match = { contains: input.q, mode: 'insensitive' as const };
      const [tasks, documents, members] = await Promise.all([
        ctx.prisma.task.findMany({
          where: { workspaceId: ctx.workspaceId, OR: [{ title: match }, { description: match }] },
          select: { id: true, title: true, status: true },
          orderBy: { updatedAt: 'desc' },
          take: 6,
        }),
        ctx.prisma.document.findMany({
          where: {
            workspaceId: ctx.workspaceId,
            title: match,
            OR: [{ authorId: ctx.dbUser.id }, { isPublic: true }],
          },
          select: { id: true, title: true },
          orderBy: { updatedAt: 'desc' },
          take: 6,
        }),
        ctx.prisma.membership.findMany({
          where: {
            workspaceId: ctx.workspaceId,
            user: { OR: [{ name: match }, { email: match }, { designation: match }] },
          },
          select: { user: { select: publicUser } },
          take: 6,
        }),
      ]);
      return { tasks, documents, people: members.map((m) => m.user) };
    }),
});
