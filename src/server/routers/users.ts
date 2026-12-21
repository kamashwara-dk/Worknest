import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, workspaceProcedure } from '../trpc';
import { memberProfile } from '../selects';

// Links are rendered as anchors, so anything but http(s) would allow script injection.
const webUrl = z
  .string()
  .url()
  .refine((v) => /^https?:\/\//i.test(v), 'Must start with http:// or https://')
  .or(z.literal(''))
  .optional();

export const usersRouter = createTRPCRouter({
  // Current user profile — no workspace scope needed
  me: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.prisma.user.findUnique({
      where: { id: ctx.dbUser!.id },
      include: {
        _count: {
          select: { tasks: true, leaveRequests: true, documents: true },
        },
      },
    });
    if (!user) throw new TRPCError({ code: 'NOT_FOUND' });
    return user;
  }),

  // List members of the active workspace
  list: workspaceProcedure
    .input(
      z.object({
        search: z.string().optional(),
        department: z.string().optional(),
        role: z.enum(['OWNER', 'ADMIN', 'MANAGER', 'MEMBER']).optional(),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const memberships = await ctx.prisma.membership.findMany({
        where: {
          workspaceId: ctx.workspaceId,
          ...(input?.role && { role: input.role }),
          ...(input?.search || input?.department
            ? {
                user: {
                  ...(input.search && {
                    OR: [
                      { name: { contains: input.search, mode: 'insensitive' } },
                      { email: { contains: input.search, mode: 'insensitive' } },
                      { designation: { contains: input.search, mode: 'insensitive' } },
                    ],
                  }),
                  ...(input.department && { department: input.department }),
                },
              }
            : {}),
        },
        include: { user: { select: memberProfile } },
        orderBy: { user: { name: 'asc' } },
      });

      return memberships.map((m) => ({ ...m.user, workspaceRole: m.role, memberSince: m.joinedAt }));
    }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100).optional(),
        avatar: webUrl,
        designation: z.string().max(100).optional(),
        department: z.string().max(100).optional(),
        phone: z.string().max(20).optional(),
        bio: z.string().max(300).optional(),
        linkedinUrl: webUrl,
        twitterUrl: webUrl,
        githubUrl: webUrl,
        websiteUrl: webUrl,
      })
    )
    .mutation(async ({ ctx, input }) => {
      const data = {
        ...input,
        // An omitted link is left alone; an empty one is cleared.
        linkedinUrl: input.linkedinUrl === '' ? null : input.linkedinUrl,
        twitterUrl: input.twitterUrl === '' ? null : input.twitterUrl,
        githubUrl: input.githubUrl === '' ? null : input.githubUrl,
        websiteUrl: input.websiteUrl === '' ? null : input.websiteUrl,
        avatar: input.avatar || undefined,
      };
      return ctx.prisma.user.update({ where: { id: ctx.dbUser!.id }, data, select: memberProfile });
    }),

});
