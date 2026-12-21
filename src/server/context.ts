import { type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import type { User, Membership } from '@prisma/client';

export type ActiveMembership = Membership & { workspace: { slug: string; name: string } };

export async function createContext(req?: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let dbUser: User | null = null;
  let dbMembership: ActiveMembership | null = null;
  let workspaceId: string | null = null;

  if (user) {
    // Resolve active workspace from the request header sent by the tRPC client.
    // Looked up together, because this runs before every API call.
    const wsId = req?.headers.get('x-workspace-id') ?? null;
    [dbUser, dbMembership] = await Promise.all([
      prisma.user.findUnique({ where: { supabaseId: user.id } }),
      wsId
        ? prisma.membership.findFirst({
            where: { workspaceId: wsId, user: { supabaseId: user.id } },
            include: { workspace: { select: { slug: true, name: true } } },
          })
        : null,
    ]);
    if (dbMembership) workspaceId = wsId;
  }

  return {
    user,
    dbUser,
    dbMembership,
    workspaceId,
    prisma,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
