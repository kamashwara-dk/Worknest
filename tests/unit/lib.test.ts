import { bucketActivity } from '@/components/analytics/charts';
import { monthGrid } from '@/components/leave/LeaveCalendar';
import { placeAbsences } from '@/components/week/WeekStrip';
import { appendMessage, confirmMessage, flattenPages, parseDbTimestamp, removeMessage } from '@/lib/messageCache';
import { safeNext } from '@/lib/safeNext';
import { toSlug } from '@/lib/slug';
import { addDays, dayFromInput, dayKey, describeDue, formatDayRange, getInitials, startOfWeek, todayAsDay } from '@/lib/utils';
import type { Message } from '@/types';

jest.mock('@/lib/trpc/client', () => ({ trpc: {} }));

describe('safeNext', () => {
  it.each([
    ['/w/acme/tasks?task=1#x', '/w/acme/tasks?task=1#x'],
    ['https://evil.test', '/workspaces'],
    ['//evil.test', '/workspaces'],
    ['/\\evil.test', '/workspaces'],
    ['/\t/evil.test', '/workspaces'],
    ['javascript:alert(1)', '/workspaces'],
    [null, '/workspaces'],
    ['', '/workspaces'],
  ])('turns %j into %j', (input, output) => expect(safeNext(input)).toBe(output));
});

describe('toSlug', () => {
  it('makes readable slugs', () => expect(toSlug('Acme & Sons, Ltd')).toMatch(/^acme/));
  it.each(['株式会社', '!!!', '   '])('never returns an empty slug for %j', (name) =>
    expect(toSlug(name)).toMatch(/^[a-z0-9-]+$/));
});

describe('calendar days', () => {
  it('keeps a chosen date the same day everywhere', () => expect(dayKey(dayFromInput('2026-03-09'))).toBe('2026-03-09'));

  it('starts weeks on Monday', () => {
    expect(dayKey(startOfWeek(dayFromInput('2026-03-15')))).toBe('2026-03-09');
    expect(dayKey(startOfWeek(dayFromInput('2026-03-09')))).toBe('2026-03-09');
  });

  it('uses the local date for today', () => expect(dayKey(todayAsDay(new Date(2026, 2, 9, 23, 59)))).toBe('2026-03-09'));

  it('writes ranges briefly', () => {
    expect(formatDayRange('2026-03-03', '2026-03-03')).toBe('3 Mar');
    expect(formatDayRange('2026-03-03', '2026-03-05')).toBe('3–5 Mar');
    expect(formatDayRange('2026-03-30', '2026-04-02')).toBe('30 Mar – 2 Apr');
  });

  it('describes due dates', () => {
    const today = dayFromInput('2026-03-09');
    expect(describeDue(addDays(today, -2), today)).toEqual({ label: '2 days late', overdue: true });
    expect(describeDue(today, today)).toEqual({ label: 'Due today', overdue: false });
    expect(describeDue(addDays(today, 1), today).label).toBe('Due tomorrow');
  });

  it('shows whole weeks around a month', () => {
    const grid = monthGrid(dayFromInput('2026-03-01'));
    expect(dayKey(grid[0])).toBe('2026-02-23');
    expect(dayKey(grid[grid.length - 1])).toBe('2026-04-05');
    expect(grid.length % 7).toBe(0);
  });
});

describe('placeAbsences', () => {
  const week = dayFromInput('2026-03-09');
  const away = (id: string, from: string, to: string) => ({
    id, name: id, startDate: dayFromInput(from), endDate: dayFromInput(to),
  });

  it('clips to the week and drops absences outside it', () => {
    const placed = placeAbsences([away('a', '2026-03-01', '2026-03-10'), away('b', '2026-04-01', '2026-04-02')], week);
    expect(placed).toEqual([expect.objectContaining({ id: 'a', start: 0, end: 1, lane: 0 })]);
  });

  it('shares a row when absences do not overlap', () => {
    const placed = placeAbsences([
      away('a', '2026-03-09', '2026-03-10'), away('b', '2026-03-10', '2026-03-11'), away('c', '2026-03-11', '2026-03-12'),
    ], week);
    expect(placed.map((p) => p.lane)).toEqual([0, 1, 0]);
  });
});

describe('message pages', () => {
  const m = (id: string) => ({ id, content: id }) as Message;
  const pages = [{ messages: [m('3'), m('4')] }, { messages: [m('1'), m('2')] }];
  const ids = (p: typeof pages) => flattenPages(p).map((x) => x.id);

  it('puts older pages first', () => expect(ids(pages)).toEqual(['1', '2', '3', '4']));

  it('adds a message once', () =>
    expect(ids(appendMessage(appendMessage(pages, m('5')), m('5')))).toEqual(['1', '2', '3', '4', '5']));

  it('replaces a draft, even if the saved copy arrived first', () => {
    const both = appendMessage(appendMessage(pages, m('tmp')), m('5'));
    expect(ids(confirmMessage(both, 'tmp', m('5')))).toEqual(['1', '2', '3', '4', '5']);
  });

  it('removes a failed draft', () =>
    expect(ids(removeMessage(appendMessage(pages, m('tmp')), 'tmp'))).toEqual(['1', '2', '3', '4']));

  it('reads database timestamps as UTC', () => {
    expect(parseDbTimestamp('2026-03-09 10:00:00.5').toISOString()).toBe('2026-03-09T10:00:00.500Z');
    expect(parseDbTimestamp('2026-03-09T10:00:00+00:00').toISOString()).toBe('2026-03-09T10:00:00.000Z');
  });
});

it('buckets activity by weekday and hour', () => {
  const grid = bucketActivity([new Date(2026, 2, 9, 14), new Date(2026, 2, 9, 14, 30), new Date(2026, 2, 15, 0)]);
  expect(grid[0][14]).toBe(2);
  expect(grid[6][0]).toBe(1);
});

it('makes initials', () => {
  expect(getInitials('Ada King Lovelace')).toBe('AL');
  expect(getInitials('  ')).toBe('?');
});
