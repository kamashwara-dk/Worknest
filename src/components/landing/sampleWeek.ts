import type { WorkloadData } from '@/components/plan/WorkloadGrid';
import type { WeekAbsence, WeekTask } from '@/components/week/WeekStrip';
import type { Task } from '@/types';

// A made-up team in a fixed week. Fixed dates keep the server and browser output identical.
const day = (n: number) => new Date(Date.UTC(2026, 2, n));

export const SAMPLE_WEEK_START = day(9);
export const SAMPLE_TODAY = day(10);

const meera = { name: 'Meera Nair' };
const tomas = { name: 'Tomás Rey' };
const aisha = { name: 'Aisha Khan' };

export const SAMPLE_WEEK_TASKS: WeekTask[] = [
  { id: 'w1', title: 'Send March invoices', dueDate: day(9), assignee: tomas },
  { id: 'w2', title: 'Fix the checkout error', dueDate: day(10), urgent: true, assignee: aisha },
  { id: 'w3', title: 'Interview two designers', dueDate: day(11), assignee: aisha },
  { id: 'w4', title: 'Review the price list', dueDate: day(11), assignee: tomas },
  { id: 'w5', title: 'Publish the help pages', dueDate: day(12), assignee: meera },
  { id: 'w6', title: 'Plan next week', dueDate: day(13), assignee: meera },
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

const load = (id: string, title: string, n: number, assigneeId: string) => ({ id, title, dueDate: day(n), assigneeId });

/** Meera's Thursday and Friday off, with two tasks still in her name. */
export const SAMPLE_WORKLOAD: WorkloadData = {
  people: [people.aisha, people.meera, { id: 'p4', name: 'Jonas Weber', avatar: null }, people.tomas],
  absences: [
    { userId: 'p2', startDate: day(9), endDate: day(10) },
    { userId: 'p1', startDate: day(12), endDate: day(13) },
  ],
  tasks: [
    load('l1', 'Fix the checkout error', 10, 'p3'), load('l2', 'Interview two designers', 11, 'p3'),
    load('l3', 'Write the brief', 11, 'p3'), load('l4', 'Book the venue', 11, 'p3'), load('l5', 'Test payments', 12, 'p3'),
    load('l6', 'Draft the newsletter', 9, 'p1'), load('l7', 'Publish the help pages', 12, 'p1'), load('l8', 'Plan next week', 13, 'p1'),
    load('l9', 'Order badges', 10, 'p4'), load('l10', 'Review the price list', 11, 'p2'), load('l11', 'Close the books', 13, 'p2'),
  ],
};
