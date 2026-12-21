import type { WeekAbsence, WeekTask } from '@/components/week/WeekStrip';
import type { Task } from '@/types';

// A made-up team in a fixed week. Fixed dates keep the server and browser output identical.
const day = (n: number) => new Date(Date.UTC(2026, 2, n));

export const SAMPLE_WEEK_START = day(9);
export const SAMPLE_TODAY = day(10);

export const SAMPLE_WEEK_TASKS: WeekTask[] = [
  { id: 'w1', title: 'Send March invoices', dueDate: day(9) },
  { id: 'w2', title: 'Fix the checkout error', dueDate: day(10), urgent: true },
  { id: 'w3', title: 'Interview two designers', dueDate: day(11) },
  { id: 'w4', title: 'Review the price list', dueDate: day(11) },
  { id: 'w5', title: 'Publish the help pages', dueDate: day(12) },
  { id: 'w6', title: 'Plan next week', dueDate: day(13) },
];

export const SAMPLE_ABSENCES: WeekAbsence[] = [
  { id: 'a1', name: 'Tomás', startDate: day(9), endDate: day(10) },
];

export const SAMPLE_REQUEST: WeekAbsence = { id: 'a2', name: 'Meera', startDate: day(12), endDate: day(13) };

const people = {
  meera: { id: 'p1', name: 'Meera Nair', avatar: null },
  tomas: { id: 'p2', name: 'Tomás Rey', avatar: null },
  aisha: { id: 'p3', name: 'Aisha Khan', avatar: null },
};

const task = (
  id: string, title: string, status: Task['status'], priority: Task['priority'],
  assignee: (typeof people)[keyof typeof people], tags: string[] = []
) => ({ id, title, status, priority, assignee, assigneeId: assignee.id, tags, dueDate: null }) as unknown as Task;

export const SAMPLE_BOARD: Task[] = [
  task('b1', 'Interview two designers', 'TODO', 'MEDIUM', people.aisha, ['hiring']),
  task('b2', 'Review the price list', 'TODO', 'MEDIUM', people.tomas),
  task('b3', 'Fix the checkout error', 'IN_PROGRESS', 'URGENT', people.aisha, ['website']),
  task('b4', 'Publish the help pages', 'IN_REVIEW', 'HIGH', people.meera, ['website']),
  task('b5', 'Send March invoices', 'DONE', 'MEDIUM', people.tomas),
];
