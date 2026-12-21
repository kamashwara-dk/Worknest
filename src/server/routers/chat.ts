import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import type { WorkspaceRole } from '@prisma/client';
import { createTRPCRouter, workspaceProcedure, workspaceManagerProcedure } from '../trpc';
import { publicUser } from '../selects';
import type { Context } from '../context';

const isManager = (role: WorkspaceRole) => role !== 'MEMBER';

/** Private channels have no member list, so they are limited to managers and above. */
async function assertChannelAccess(
  ctx: { prisma: Context['prisma']; workspaceId: string; dbMembership: { role: WorkspaceRole } },
  channelId: string
) {
  const channel = await ctx.prisma.channel.findFirst({
    where: { id: channelId, workspaceId: ctx.workspaceId },
    select: { isPrivate: true },
  });
  if (!channel || (channel.isPrivate && !isManager(ctx.dbMembership.role))) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Channel not found' });
  }
}

export const chatRouter = createTRPCRouter({
  // ── Channels ──────────────────────────────────────────────────────────────
  channels: createTRPCRouter({
    list: workspaceProcedure.query(async ({ ctx }) => {
      return ctx.prisma.channel.findMany({
        where: {
          workspaceId: ctx.workspaceId,
          ...(!isManager(ctx.dbMembership.role) && { isPrivate: false }),
        },
        orderBy: { createdAt: 'asc' },
        include: { _count: { select: { messages: true } } },
      });
    }),

    create: workspaceManagerProcedure
      .input(z.object({
        name: z.string().trim().toLowerCase()
          .regex(/^[\p{L}\p{N}][\p{L}\p{N}-]{0,49}$/u, 'Use letters, numbers and hyphens'),
        description: z.string().max(200).optional(),
        isPrivate: z.boolean().default(false),
      }))
      .mutation(async ({ ctx, input }) => {
        const taken = await ctx.prisma.channel.findUnique({
          where: { workspaceId_name: { workspaceId: ctx.workspaceId, name: input.name } },
        });
        if (taken) {
          throw new TRPCError({ code: 'CONFLICT', message: 'A channel with that name already exists' });
        }
        return ctx.prisma.channel.create({
          data: { ...input, workspaceId: ctx.workspaceId },
        });
      }),
  }),

  // ── Messages (channel) ────────────────────────────────────────────────────
  messages: createTRPCRouter({
    list: workspaceProcedure
      .input(z.object({
        channelId: z.string(),
        cursor: z.string().optional(),
        limit: z.number().int().min(1).max(100).default(50),
      }))
      .query(async ({ ctx, input }) => {
        await assertChannelAccess(ctx, input.channelId);
        const messages = await ctx.prisma.message.findMany({
          where: { channelId: input.channelId, channel: { workspaceId: ctx.workspaceId } },
          include: { sender: { select: publicUser } },
          orderBy: { createdAt: 'desc' },
          take: input.limit + 1,
          ...(input.cursor && { cursor: { id: input.cursor }, skip: 1 }),
        });

        let nextCursor: string | undefined;
        if (messages.length > input.limit) nextCursor = messages.pop()?.id;
        return { messages: messages.reverse(), nextCursor };
      }),

    send: workspaceProcedure
      .input(z.object({
        channelId: z.string(),
        content: z.string().min(1).max(4000),
      }))
      .mutation(async ({ ctx, input }) => {
        await assertChannelAccess(ctx, input.channelId);
        return ctx.prisma.message.create({
          data: { ...input, senderId: ctx.dbUser.id },
          include: { sender: { select: publicUser } },
        });
      }),

    edit: workspaceProcedure
      .input(z.object({ id: z.string(), content: z.string().min(1).max(4000) }))
      .mutation(async ({ ctx, input }) => {
        const existing = await ctx.prisma.message.findFirst({
          where: {
            id: input.id,
            senderId: ctx.dbUser.id,
            OR: [
              { channel: { workspaceId: ctx.workspaceId } },
              { conversation: { workspaceId: ctx.workspaceId } },
            ],
          },
          select: { id: true },
        });
        if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Message not found' });
        return ctx.prisma.message.update({
          where: { id: existing.id },
          data: { content: input.content, editedAt: new Date() },
          include: { sender: { select: publicUser } },
        });
      }),
  }),

  // ── Direct Messages ───────────────────────────────────────────────────────
  dm: createTRPCRouter({
    // List all DM conversations for the current user in this workspace
    conversations: workspaceProcedure.query(async ({ ctx }) => {
      const convs = await ctx.prisma.conversation.findMany({
        where: {
          workspaceId: ctx.workspaceId,
          OR: [
            { memberOneId: ctx.dbUser.id },
            { memberTwoId: ctx.dbUser.id },
          ],
        },
        include: {
          memberOne: { select: { id: true, name: true, avatar: true, email: true } },
          memberTwo: { select: { id: true, name: true, avatar: true, email: true } },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: { name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      // Return with the "other" member resolved
      return convs
        .map((c) => ({
          ...c,
          other: c.memberOneId === ctx.dbUser.id ? c.memberTwo : c.memberOne,
          lastMessage: c.messages[0] ?? null,
        }))
        .sort((a, b) =>
          (b.lastMessage?.createdAt ?? b.createdAt).getTime() -
          (a.lastMessage?.createdAt ?? a.createdAt).getTime()
        );
    }),

    // Get or create a conversation between current user and another member
    getOrCreate: workspaceProcedure
      .input(z.object({ otherUserId: z.string() }))
      .mutation(async ({ ctx, input }) => {
        if (input.otherUserId === ctx.dbUser.id) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Cannot DM yourself' });
        }

        // Verify the other user is a workspace member
        const otherMembership = await ctx.prisma.membership.findUnique({
          where: {
            userId_workspaceId: { userId: input.otherUserId, workspaceId: ctx.workspaceId },
          },
        });
        if (!otherMembership) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'User is not a member of this workspace' });
        }

        // Canonical ordering: smaller id is always memberOne
        const [memberOneId, memberTwoId] = [ctx.dbUser.id, input.otherUserId].sort();

        const conversation = await ctx.prisma.conversation.upsert({
          where: {
            workspaceId_memberOneId_memberTwoId: {
              workspaceId: ctx.workspaceId,
              memberOneId,
              memberTwoId,
            },
          },
          update: {},
          create: { workspaceId: ctx.workspaceId, memberOneId, memberTwoId },
          include: {
            memberOne: { select: { id: true, name: true, avatar: true, email: true } },
            memberTwo: { select: { id: true, name: true, avatar: true, email: true } },
          },
        });

        return {
          ...conversation,
          other: conversation.memberOneId === ctx.dbUser.id
            ? conversation.memberTwo
            : conversation.memberOne,
        };
      }),

    // List messages in a DM conversation (cursor-based pagination)
    messages: workspaceProcedure
      .input(z.object({
        conversationId: z.string(),
        cursor: z.string().optional(),
        limit: z.number().int().min(1).max(100).default(50),
      }))
      .query(async ({ ctx, input }) => {
        // Verify caller is a participant
        const conv = await ctx.prisma.conversation.findFirst({
          where: {
            id: input.conversationId,
            workspaceId: ctx.workspaceId,
            OR: [{ memberOneId: ctx.dbUser.id }, { memberTwoId: ctx.dbUser.id }],
          },
        });
        if (!conv) throw new TRPCError({ code: 'FORBIDDEN' });

        const messages = await ctx.prisma.message.findMany({
          where: { conversationId: input.conversationId },
          include: { sender: { select: publicUser } },
          orderBy: { createdAt: 'desc' },
          take: input.limit + 1,
          ...(input.cursor && { cursor: { id: input.cursor }, skip: 1 }),
        });

        let nextCursor: string | undefined;
        if (messages.length > input.limit) nextCursor = messages.pop()?.id;
        return { messages: messages.reverse(), nextCursor };
      }),

    // Send a DM
    send: workspaceProcedure
      .input(z.object({
        conversationId: z.string(),
        content: z.string().min(1).max(4000),
      }))
      .mutation(async ({ ctx, input }) => {
        // Verify caller is a participant
        const conv = await ctx.prisma.conversation.findFirst({
          where: {
            id: input.conversationId,
            workspaceId: ctx.workspaceId,
            OR: [{ memberOneId: ctx.dbUser.id }, { memberTwoId: ctx.dbUser.id }],
          },
        });
        if (!conv) throw new TRPCError({ code: 'FORBIDDEN' });

        return ctx.prisma.message.create({
          data: {
            conversationId: input.conversationId,
            senderId: ctx.dbUser.id,
            content: input.content,

          },
          include: { sender: { select: publicUser } },
        });
      }),
  }),
});
