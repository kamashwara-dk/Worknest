'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronsUpDown, Inbox, Plus } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Count } from '@/components/ui/Badge';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/Menu';
import { Wordmark } from '@/components/ui/Wordmark';
import { trpc } from '@/lib/trpc/client';
import { cn, getInitials } from '@/lib/utils';
import { useChatStore } from '@/store/useChatStore';
import { useUIStore } from '@/store/useUIStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { isActive, personalNav, workspaceNav, type NavLink } from './nav';

function WorkspaceSwitcher() {
  const router = useRouter();
  const { workspaceId, workspaceName } = useWorkspaceStore();
  const { data: workspaces } = trpc.workspaces.list.useQuery();

  return (
    <Menu>
      <MenuTrigger className="flex w-full items-center gap-2.5 rounded-md border border-line bg-surface px-2.5 py-2 text-left hover:border-line-strong">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-sm bg-teal text-sm font-bold text-on-teal">
          {getInitials(workspaceName ?? '?')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="sr-only">Switch workspace. Current: </span>
          <span className="block truncate font-semibold">{workspaceName ?? 'Choose a workspace'}</span>
        </span>
        <ChevronsUpDown size={16} aria-hidden className="shrink-0 text-ink-soft" />
      </MenuTrigger>
      <MenuContent align="start" className="w-60">
        <MenuLabel>Your workspaces</MenuLabel>
        {workspaces?.map((ws) => (
          <MenuItem key={ws.id} onSelect={() => router.push(`/w/${ws.slug}/dashboard`)}>
            <span className="min-w-0 flex-1 truncate">{ws.name}</span>
            {ws.id === workspaceId && <Check size={16} aria-label="Current" className="text-teal" />}
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem onSelect={() => router.push('/workspaces')}>
          <Plus size={16} aria-hidden /> Join or create a workspace
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function NavItem({ link, count = 0, onNavigate }: { link: NavLink; count?: number; onNavigate?: () => void }) {
  const active = isActive(usePathname(), link.href);
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-9 items-center gap-2.5 rounded-md px-2.5',
        active ? 'bg-teal-wash font-semibold text-ink' : 'text-ink-soft hover:bg-band-raised/50 hover:text-ink'
      )}
    >
      <link.icon size={18} aria-hidden className={cn('shrink-0', active && 'text-teal')} />
      <span className="flex-1">{link.label}</span>
      {count > 0 && <><Count value={count} /><span className="sr-only">unread</span></>}
    </Link>
  );
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const slug = useWorkspaceStore((s) => s.workspaceSlug);
  const unread = useChatStore((s) => Object.values(s.unread).reduce((sum, n) => sum + n, 0));
  const { data: me } = trpc.users.me.useQuery();

  const groups = [
    ...(slug ? workspaceNav(slug) : []),
    {
      label: 'You',
      links: me?.isSuperAdmin
        ? [...personalNav, { label: 'User feedback', href: '/admin/feedback', icon: Inbox }]
        : personalNav,
    },
  ];

  return (
    <div className="flex h-full flex-col gap-5">
      <WorkspaceSwitcher />
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 px-2.5 text-sm text-ink-soft">{group.label}</p>
            <ul className="space-y-0.5">
              {group.links.map((link) => (
                <li key={link.href}>
                  <NavItem link={link} count={link.label === 'Chat' ? unread : 0} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export function Sidebar() {
  const { navOpen, setNavOpen } = useUIStore();
  return (
    <>
      <aside data-theme="dark" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col gap-5 bg-band px-3 py-4 lg:flex">
        <Link href="/workspaces" className="self-start rounded-sm px-1.5"><Wordmark /></Link>
        <div className="min-h-0 flex-1"><Navigation /></div>
      </aside>
      <Dialog open={navOpen} onOpenChange={setNavOpen} title="Menu" side="left">
        <Navigation onNavigate={() => setNavOpen(false)} />
      </Dialog>
    </>
  );
}

/** Four most-used places within thumb reach; everything else is under Menu. */
export function MobileTabs() {
  const pathname = usePathname();
  const slug = useWorkspaceStore((s) => s.workspaceSlug);
  const hasUnread = useChatStore((s) => Object.values(s.unread).some((n) => n > 0));
  if (!slug) return null;

  const [work, team] = workspaceNav(slug);
  const tabs = [work.links[0], work.links[1], team.links[0], team.links[1]];

  return (
    <nav
      aria-label="Quick access"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden"
    >
      {tabs.map((tab) => {
        const active = isActive(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex h-15 flex-col items-center justify-center gap-0.5 text-sm short:h-11 short:flex-row short:gap-2 focus-visible:-outline-offset-2',
              active ? 'font-semibold text-teal' : 'text-ink-soft'
            )}
          >
            <span className="relative">
              <tab.icon size={20} aria-hidden />
              {tab.label === 'Chat' && hasUnread && (
                <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-teal">
                  <span className="sr-only">Unread messages</span>
                </span>
              )}
            </span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
