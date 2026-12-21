import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import {
  createTRPCRouter,
  protectedProcedure,
  workspaceProcedure,
  workspaceAdminProcedure,
  workspaceOwnerProcedure,
} from '../trpc';
import { generateJoinCode, normaliseJoinCode } from '@/lib/joinCode';
import { toSlug } from '@/lib/slug';
import { ratelimit } from '@/lib/redis';
import { publicUser, publicWorkspace } from '../selects';

export const workspacesRouter = createTRPCRouter({
  // ── List all workspaces the current user belongs to ──────────────────────
  list: protectedProcedure.query(async ({ ctx }) => {
    const memberships = await ctx.prisma.membership.findMany({
      where: { userId: ctx.dbUser!.id },
      include: {
        workspace: { select: { ...publicWorkspace, _count: { select: { memberships: true } } } },
      },
      orderBy: { joinedAt: 'asc' },
    });
    return memberships.map((m) => ({
      ...m.workspace,
      role: m.role,
      membershipId: m.id,
    }));
  }),

  // ── Get a single workspace by slug ───────────────────────────────────────
  bySlug: protectedProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findUnique({
        where: { slug: input.slug },
        select: { ...publicWorkspace, _count: { select: { memberships: true } } },
      });
      if (!workspace) throw new TRPCError({ code: 'NOT_FOUND' });

      // Verify caller is a member
      const membership = await ctx.prisma.membership.findUnique({
        where: {
          userId_workspaceId: { userId: ctx.dbUser!.id, workspaceId: workspace.id },
        },
      });
      if (!membership) throw new TRPCError({ code: 'FORBIDDEN' });

      return { ...workspace, role: membership.role };
    }),

  // ── Create a new workspace ───────────────────────────────────────────────
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(2).max(80),
        logoUrl: z.string().url().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const baseSlug = toSlug(input.name);

      // Ensure slug uniqueness by appending a short suffix if needed
      let slug = baseSlug;
      const existing = await ctx.prisma.workspace.findUnique({ where: { slug } });
      if (existing) {
        slug = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`;
      }

      const workspace = await ctx.prisma.workspace.create({
        data: {
          name: input.name,
          slug,
          logoUrl: input.logoUrl ?? null,
          ownerId: ctx.dbUser!.id,
          joinCode: generateJoinCode(),
          memberships: {
            create: {
              userId: ctx.dbUser!.id,
              role: 'OWNER',
            },
          },
          // Seed default channels
          channels: {
            create: [
              { name: 'general', description: 'General team discussions' },
              { name: 'announcements', description: 'Company announcements' },
            ],
          },
        },
        select: publicWorkspace,
      });

      return workspace;
    }),

  // ── Update workspace name / logo (admin+) ────────────────────────────────
  update: workspaceAdminProcedure
    .input(
      z.object({
        name: z.string().min(2).max(80).optional(),
        logoUrl: z.string().url().optional().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.workspace.update({
        where: { id: ctx.workspaceId },
        data: {
          ...(input.name && { name: input.name }),
          ...(input.logoUrl !== undefined && { logoUrl: input.logoUrl }),
        },
        select: publicWorkspace,
      });
    }),

  // ── Delete workspace (owner only) ────────────────────────────────────────
  delete: workspaceOwnerProcedure.mutation(async ({ ctx }) => {
    await ctx.prisma.workspace.delete({ where: { id: ctx.workspaceId } });
    return { success: true };
  }),

  // ── Members sub-router ───────────────────────────────────────────────────
  members: createTRPCRouter({
    list: workspaceProcedure.query(async ({ ctx }) => {
      return ctx.prisma.membership.findMany({
        where: { workspaceId: ctx.workspaceId },
        include: { user: { select: publicUser } },
        orderBy: { joinedAt: 'asc' },
      });
    }),

    updateRole: workspaceAdminProcedure
      .input(
        z.object({
          userId: z.string(),
          role: z.enum(['ADMIN', 'MANAGER', 'MEMBER']),
        })
      )
      .mutation(async ({ ctx, input }) => {
        // Cannot change the owner's role
        const workspace = await ctx.prisma.workspace.findUnique({
          where: { id: ctx.workspaceId },
        });
        if (workspace?.ownerId === input.userId) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: "Cannot change the owner's role" });
        }
        return ctx.prisma.membership.update({
          where: {
            userId_workspaceId: { userId: input.userId, workspaceId: ctx.workspaceId },
          },
          data: { role: input.role },
        });
      }),

    remove: workspaceAdminProcedure
      .input(z.object({ userId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const workspace = await ctx.prisma.workspace.findUnique({
          where: { id: ctx.workspaceId },
        });
        if (workspace?.ownerId === input.userId) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Cannot remove the workspace owner' });
        }
        await ctx.prisma.membership.delete({
          where: {
            userId_workspaceId: { userId: input.userId, workspaceId: ctx.workspaceId },
          },
        });
        return { success: true };
      }),

    leave: workspaceProcedure.mutation(async ({ ctx }) => {
      const workspace = await ctx.prisma.workspace.findUnique({
        where: { id: ctx.workspaceId },
      });
      if (workspace?.ownerId === ctx.dbUser.id) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Transfer ownership before leaving',
        });
      }
      await ctx.prisma.membership.delete({
        where: {
          userId_workspaceId: { userId: ctx.dbUser.id, workspaceId: ctx.workspaceId },
        },
      });
      return { success: true };
    }),
  }),

  // ── Join code management (OWNER only) ───────────────────────────────────

  getJoinCode: workspaceOwnerProcedure.query(async ({ ctx }) => {
    const ws = await ctx.prisma.workspace.findUnique({
      where: { id: ctx.workspaceId },
      select: { joinCode: true, joinCodeEnabled: true },
    });
    if (!ws) throw new TRPCError({ code: 'NOT_FOUND' });
    return ws;
  }),

  regenerateJoinCode: workspaceOwnerProcedure.mutation(async ({ ctx }) => {
    let joinCode = generateJoinCode();
    while (await ctx.prisma.workspace.findUnique({ where: { joinCode } })) {
      joinCode = generateJoinCode();
    }
    return ctx.prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: { joinCode },
      select: { joinCode: true, joinCodeEnabled: true },
    });
  }),

  toggleJoinCode: workspaceOwnerProcedure.mutation(async ({ ctx }) => {
    const ws = await ctx.prisma.workspace.findUnique({
      where: { id: ctx.workspaceId },
      select: { joinCodeEnabled: true },
    });
    if (!ws) throw new TRPCError({ code: 'NOT_FOUND' });
    return ctx.prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: { joinCodeEnabled: !ws.joinCodeEnabled },
      select: { joinCode: true, joinCodeEnabled: true },
    });
  }),

  // Join a workspace by entering its code (any authenticated user)
  joinByCode: protectedProcedure
    .input(z.object({ code: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // Codes are short, so guessing must be slow. If Redis is down, joining still works.
      if (ratelimit) {
        const allowed = await ratelimit
          .limit(`join:${ctx.dbUser!.id}`)
          .then((r) => r.success)
          .catch((error) => {
            console.error('Rate limiter unavailable:', error);
            return true;
          });
        if (!allowed) {
          throw new TRPCError({
            code: 'TOO_MANY_REQUESTS',
            message: 'Too many attempts. Wait a minute and try again.',
          });
        }
      }

      const normalised = normaliseJoinCode(input.code);

      const found = await ctx.prisma.workspace.findUnique({
        where: { joinCode: normalised },
        select: { ...publicWorkspace, joinCodeEnabled: true },
      });

      if (!found) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'No workspace uses that code. Check it and try again.' });
      }
      const { joinCodeEnabled, ...workspace } = found;
      if (!joinCodeEnabled) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'This workspace is not accepting new members by code' });
      }

      // Already a member?
      const existing = await ctx.prisma.membership.findUnique({
        where: { userId_workspaceId: { userId: ctx.dbUser!.id, workspaceId: workspace.id } },
      });
      if (existing) {
        // Just return the workspace so the client can navigate there
        return { membership: existing, workspace };
      }

      const membership = await ctx.prisma.membership.create({
        data: { userId: ctx.dbUser!.id, workspaceId: workspace.id, role: 'MEMBER' },
      });

      return { membership, workspace };
    }),

  // ── Invite links (OWNER only) ────────────────────────────────────────────

  inviteLinks: createTRPCRouter({
    list: workspaceOwnerProcedure.query(async ({ ctx }) => {
      return ctx.prisma.workspaceInviteLink.findMany({
        where: { workspaceId: ctx.workspaceId },
        include: { createdBy: { select: { name: true, avatar: true } } },
        orderBy: { createdAt: 'desc' },
      });
    }),

    create: workspaceOwnerProcedure
      .input(
        z.object({
          label: z.string().max(80).optional(),
          maxUses: z.number().int().positive().optional(),
          expiresInDays: z.number().int().positive().max(365).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const expiresAt = input.expiresInDays
          ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
          : null;
        return ctx.prisma.workspaceInviteLink.create({
          data: {
            workspaceId: ctx.workspaceId,
            createdById: ctx.dbUser.id,
            label: input.label ?? null,
            maxUses: input.maxUses ?? null,
            expiresAt,
          },
        });
      }),

    deactivate: workspaceOwnerProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const link = await ctx.prisma.workspaceInviteLink.findUnique({ where: { id: input.id } });
        if (!link || link.workspaceId !== ctx.workspaceId) throw new TRPCError({ code: 'NOT_FOUND' });
        return ctx.prisma.workspaceInviteLink.update({
          where: { id: input.id },
          data: { isActive: false },
        });
      }),

    delete: workspaceOwnerProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const link = await ctx.prisma.workspaceInviteLink.findUnique({ where: { id: input.id } });
        if (!link || link.workspaceId !== ctx.workspaceId) throw new TRPCError({ code: 'NOT_FOUND' });
        await ctx.prisma.workspaceInviteLink.delete({ where: { id: input.id } });
        return { success: true };
      }),

    // Preview an invite link (public — no workspace header needed)
    preview: protectedProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ ctx, input }) => {
        const link = await ctx.prisma.workspaceInviteLink.findUnique({
          where: { token: input.token },
          include: {
            workspace: { select: { id: true, name: true, slug: true, logoUrl: true } },
            createdBy: { select: { name: true, avatar: true } },
          },
        });

        if (!link) throw new TRPCError({ code: 'NOT_FOUND' });

        const expired = link.expiresAt && link.expiresAt < new Date();
        const maxedOut = link.maxUses !== null && link.useCount >= link.maxUses;

        return {
          ...link,
          isValid: link.isActive && !expired && !maxedOut,
          reason: !link.isActive ? 'deactivated'
            : expired ? 'expired'
            : maxedOut ? 'max_uses_reached'
            : null,
        };
      }),

    // Accept an invite link (any authenticated user)
    accept: protectedProcedure
      .input(z.object({ token: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const link = await ctx.prisma.workspaceInviteLink.findUnique({
          where: { token: input.token },
          include: { workspace: { select: publicWorkspace } },
        });

        if (!link) throw new TRPCError({ code: 'NOT_FOUND' });
        if (!link.isActive) throw new TRPCError({ code: 'FORBIDDEN', message: 'This invite link has been deactivated' });
        if (link.expiresAt && link.expiresAt < new Date()) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'This invite link has expired' });
        }
        if (link.maxUses !== null && link.useCount >= link.maxUses) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'This invite link has reached its maximum uses' });
        }

        // Already a member — just return workspace
        const existing = await ctx.prisma.membership.findUnique({
          where: { userId_workspaceId: { userId: ctx.dbUser!.id, workspaceId: link.workspaceId } },
        });
        if (existing) return { membership: existing, workspace: link.workspace };

        // Claim a use first; the condition stops parallel joins from passing the limit.
        const membership = await ctx.prisma.$transaction(async (tx) => {
          const claimed = await tx.workspaceInviteLink.updateMany({
            where: {
              id: link.id,
              isActive: true,
              ...(link.maxUses !== null && { useCount: { lt: link.maxUses } }),
            },
            data: { useCount: { increment: 1 } },
          });
          if (claimed.count === 0) {
            throw new TRPCError({ code: 'FORBIDDEN', message: 'This invite link has reached its maximum uses' });
          }
          return tx.membership.create({
            data: { userId: ctx.dbUser!.id, workspaceId: link.workspaceId, role: 'MEMBER' },
          });
        });

        return { membership, workspace: link.workspace };
      }),
  }),
});
