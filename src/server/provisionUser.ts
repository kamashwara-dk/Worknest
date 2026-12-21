import { Prisma } from '@prisma/client';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';

/**
 * Finds or creates the database record for a signed-in Supabase user.
 * Identity always comes from the verified session, never from request input.
 */
export async function provisionUser(authUser: SupabaseUser) {
  const existing = await prisma.user.findUnique({ where: { supabaseId: authUser.id } });
  if (existing) return { user: existing, created: false };

  const meta = authUser.user_metadata ?? {};
  const name = String(meta.full_name || meta.name || authUser.email?.split('@')[0] || 'User').slice(0, 100);

  try {
    const user = await prisma.user.create({
      data: {
        supabaseId: authUser.id,
        email: authUser.email!,
        name,
        department: meta.department ? String(meta.department).slice(0, 100) : null,
        avatar: meta.avatar_url ? String(meta.avatar_url) : null,
      },
    });
    return { user, created: true };
  } catch (error) {
    // Parallel first requests can race; the loser reads the winner's row.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const user = await prisma.user.findUnique({ where: { supabaseId: authUser.id } });
      if (user) return { user, created: false };
    }
    throw error;
  }
}
