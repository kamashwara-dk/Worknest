import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { ZodError } from 'zod';
import { type Context } from './context';
import { provisionUser } from './provisionUser';

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // A cause means something unplanned was thrown. Its text can describe the database, so it stays in the log.
    const unplanned = error.code === 'INTERNAL_SERVER_ERROR' && !!error.cause;
    return {
      ...shape,
      message: unplanned ? 'Something went wrong on our side. Try again in a moment.' : shape.message,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;

// ─── Auth middleware ──────────────────────────────────────────────────────────
// Ensures a Supabase session exists and auto-provisions the DB user record.

const enforceUserIsAuthed = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  const dbUser = ctx.dbUser ?? (await provisionUser(ctx.user)).user;

  return next({ ctx: { ...ctx, user: ctx.user, dbUser } });
});

// ─── Workspace middleware ─────────────────────────────────────────────────────
// Ensures the user is an active member of the workspace in the request header.

const enforceWorkspaceMember = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: 'UNAUTHORIZED' });
  if (!ctx.dbUser) throw new TRPCError({ code: 'UNAUTHORIZED' });
  if (!ctx.workspaceId || !ctx.dbMembership) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'No active workspace. Select a workspace first.',
    });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      dbUser: ctx.dbUser,
      workspaceId: ctx.workspaceId,
      dbMembership: ctx.dbMembership,
    },
  });
});

const enforceWorkspaceManager = t.middleware(({ ctx, next }) => {
  if (!ctx.user || !ctx.dbUser || !ctx.workspaceId || !ctx.dbMembership) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  const role = ctx.dbMembership.role;
  if (role !== 'MANAGER' && role !== 'ADMIN' && role !== 'OWNER') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Manager access required' });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      dbUser: ctx.dbUser,
      workspaceId: ctx.workspaceId,
      dbMembership: ctx.dbMembership,
    },
  });
});

const enforceWorkspaceAdmin = t.middleware(({ ctx, next }) => {
  if (!ctx.user || !ctx.dbUser || !ctx.workspaceId || !ctx.dbMembership) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  const role = ctx.dbMembership.role;
  if (role !== 'ADMIN' && role !== 'OWNER') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      dbUser: ctx.dbUser,
      workspaceId: ctx.workspaceId,
      dbMembership: ctx.dbMembership,
    },
  });
});

const enforceWorkspaceOwner = t.middleware(({ ctx, next }) => {
  if (!ctx.user || !ctx.dbUser || !ctx.workspaceId || !ctx.dbMembership) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  if (ctx.dbMembership.role !== 'OWNER') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the workspace owner can do this' });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      dbUser: ctx.dbUser,
      workspaceId: ctx.workspaceId,
      dbMembership: ctx.dbMembership,
    },
  });
});


// ─── Exported procedures ──────────────────────────────────────────────────────

export const protectedProcedure = t.procedure.use(enforceUserIsAuthed);


// Super admin — system-wide, not workspace-scoped
export const superAdminProcedure = t.procedure.use(enforceUserIsAuthed).use(
  t.middleware(({ ctx, next }) => {
    if (!ctx.dbUser?.isSuperAdmin) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Super admin access required' });
    }
    return next({ ctx: { ...ctx, dbUser: ctx.dbUser } });
  })
);

// Workspace-scoped procedures (require x-workspace-id header + membership)
export const workspaceProcedure        = t.procedure.use(enforceUserIsAuthed).use(enforceWorkspaceMember);
export const workspaceManagerProcedure = t.procedure.use(enforceUserIsAuthed).use(enforceWorkspaceMember).use(enforceWorkspaceManager);
export const workspaceAdminProcedure   = t.procedure.use(enforceUserIsAuthed).use(enforceWorkspaceMember).use(enforceWorkspaceAdmin);
export const workspaceOwnerProcedure   = t.procedure.use(enforceUserIsAuthed).use(enforceWorkspaceMember).use(enforceWorkspaceOwner);
