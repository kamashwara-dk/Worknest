import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(date: Date | string): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatTime(date: Date | string): string {
  return format(new Date(date), 'h:mm a');
}

// ── Calendar days ────────────────────────────────────────────────────────────
// Due dates and leave dates are whole days stored at UTC midnight. They must be read
// back in UTC, or people west of Greenwich see the previous day.

const DAY_MS = 86_400_000;

/** "2026-03-09" for a stored calendar day. */
export function dayKey(date: Date | string): string {
  return new Date(date).toISOString().slice(0, 10);
}

/** The stored form of a "YYYY-MM-DD" form value. */
export function dayFromInput(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Today in the viewer's own timezone, as a stored calendar day. */
export function todayAsDay(now = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(day: Date, amount: number): Date {
  return new Date(day.getTime() + amount * DAY_MS);
}

/** Monday of the week containing `day`. */
export function startOfWeek(day: Date): Date {
  return addDays(day, -((day.getUTCDay() + 6) % 7));
}

export function formatDay(
  date: Date | string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
): string {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date));
}

/** "3 Mar", "3–5 Mar" or "30 Mar – 2 Apr". */
export function formatDayRange(start: Date | string, end: Date | string): string {
  const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (dayKey(start) === dayKey(end)) return formatDay(start, short);
  if (dayKey(start).slice(0, 7) === dayKey(end).slice(0, 7)) {
    return `${new Date(start).getUTCDate()}–${formatDay(end, short)}`;
  }
  return `${formatDay(start, short)} – ${formatDay(end, short)}`;
}

/** Describes a due date relative to today. */
export function describeDue(due: Date | string, today = todayAsDay()): { label: string; overdue: boolean } {
  const days = Math.round((new Date(dayKey(due)).getTime() - today.getTime()) / DAY_MS);
  if (days < 0) return { label: days === -1 ? '1 day late' : `${-days} days late`, overdue: true };
  if (days === 0) return { label: 'Due today', overdue: false };
  if (days === 1) return { label: 'Due tomorrow', overdue: false };
  return { label: `Due ${formatDay(due, { day: 'numeric', month: 'short' })}`, overdue: false };
}

// ── Labels ───────────────────────────────────────────────────────────────────

export const STATUS_LABEL = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  DONE: 'Done',
} as const;

export const PRIORITY_LABEL = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Urgent' } as const;

export const LEAVE_TYPE_LABEL = {
  SICK: 'Sick',
  CASUAL: 'Casual',
  EARNED: 'Earned',
  MATERNITY: 'Maternity',
  PATERNITY: 'Paternity',
  UNPAID: 'Unpaid',
} as const;

export const LEAVE_STATUS_LABEL = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Declined',
  CANCELLED: 'Cancelled',
} as const;

export const ROLE_LABEL = { OWNER: 'Owner', ADMIN: 'Admin', MANAGER: 'Manager', MEMBER: 'Member' } as const;

export function isManagerRole(role: string | null | undefined): boolean {
  return role === 'OWNER' || role === 'ADMIN' || role === 'MANAGER';
}

/** Each person keeps one colour everywhere. White text passes 4.5:1 on all of them; none is marigold, which means away. */
const PERSON_COLORS = ['#b03a63', '#7449bd', '#3a5fc4', '#0b7189', '#1f7a4d', '#a8462c', '#8f3c9e', '#5a6a1c'];

export function personColor(name: string): string {
  let hash = 0;
  for (const char of name.trim().toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return PERSON_COLORS[hash % PERSON_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = [...parts[0]][0];
  const last = parts.length > 1 ? [...parts[parts.length - 1]][0] : '';
  return (first + last).toUpperCase();
}
