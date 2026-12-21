import { redirect } from 'next/navigation';
import { AppFrame } from '@/components/layout/AppFrame';
import { WorkspaceGate } from '@/components/layout/WorkspaceGate';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const membership = await prisma.membership.findFirst({
    where: { user: { supabaseId: user.id }, workspace: { slug } },
    select: { role: true, workspace: { select: { id: true, slug: true, name: true } } },
  });
  if (!membership) redirect('/workspaces');

  const { workspace, role } = membership;
  return (
    <AppFrame>
      <WorkspaceGate id={workspace.id} slug={workspace.slug} name={workspace.name} role={role}>
        {children}
      </WorkspaceGate>
    </AppFrame>
  );
}
