'use client';

import { useEffect } from 'react';
import type { WorkspaceRole } from '@prisma/client';
import { SkeletonList } from '@/components/ui/Page';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

/**
 * Puts the workspace from the URL into the store, and holds the page back until it is
 * there. Otherwise a page could query, or show role-based actions for, the last workspace.
 */
export function WorkspaceGate({
  id, slug, name, role, children,
}: {
  id: string;
  slug: string;
  name: string;
  role: WorkspaceRole;
  children: React.ReactNode;
}) {
  const setWorkspace = useWorkspaceStore((s) => s.setWorkspace);
  const ready = useWorkspaceStore((s) => s.workspaceId === id && s.workspaceRole === role);

  useEffect(() => {
    setWorkspace({ id, slug, name, role });
  }, [id, slug, name, role, setWorkspace]);

  return ready ? children : <SkeletonList />;
}
