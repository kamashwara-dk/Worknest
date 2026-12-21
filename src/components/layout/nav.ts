import {
  CalendarDays, CalendarOff, ChartNoAxesColumn, FileText, Megaphone, MessageSquare,
  Scale, Settings, SquareCheck, StickyNote, UserRound, Users, type LucideIcon,
} from 'lucide-react';

export interface NavLink {
  label: string;
  href: string;
  icon: LucideIcon;
}

export function workspaceNav(slug: string): { label: string; links: NavLink[] }[] {
  const base = `/w/${slug}`;
  return [
    {
      label: 'Work',
      links: [
        { label: 'This week', href: `${base}/dashboard`, icon: CalendarDays },
        { label: 'Tasks', href: `${base}/tasks`, icon: SquareCheck },
        { label: 'Workload', href: `${base}/workload`, icon: Scale },
        { label: 'Documents', href: `${base}/documents`, icon: FileText },
        { label: 'Analytics', href: `${base}/analytics`, icon: ChartNoAxesColumn },
      ],
    },
    {
      label: 'Team',
      links: [
        { label: 'Chat', href: `${base}/chat`, icon: MessageSquare },
        { label: 'Leave', href: `${base}/leaves`, icon: CalendarOff },
        { label: 'People', href: `${base}/team`, icon: Users },
        { label: 'Announcements', href: `${base}/announcements`, icon: Megaphone },
        { label: 'Settings', href: `${base}/settings`, icon: Settings },
      ],
    },
  ];
}

export const personalNav: NavLink[] = [
  { label: 'My notes', href: '/notes', icon: StickyNote },
  { label: 'My profile', href: '/profile', icon: UserRound },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
