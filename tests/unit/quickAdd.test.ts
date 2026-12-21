import { parseQuickTask } from '@/lib/quickAdd';

const today = new Date('2026-03-10T00:00:00Z'); // a Tuesday
const people = [
  { id: 'milo', name: 'Milo Reed' }, { id: 'sam1', name: 'Sam Lee' }, { id: 'sam2', name: 'Sam Okoro' }, { id: 'me', name: 'Olive Hart' },
];
const read = (text: string, ignore?: Parameters<typeof parseQuickTask>[4]) => {
  const { dueDate, assignee, ...rest } = parseQuickTask(text, people, today, 'me', ignore);
  return { ...rest, due: dueDate?.toISOString().slice(0, 10), who: assignee?.id };
};

it('reads a whole sentence', () => {
  expect(read('Send the invoices to Milo Friday urgent #finance')).toEqual({
    title: 'Send the invoices', who: 'milo', due: '2026-03-13', priority: 'URGENT', tags: ['finance'],
  });
});

it.each([
  ['today', '2026-03-10'], ['by tomorrow', '2026-03-11'], ['tuesday', '2026-03-10'], ['monday', '2026-03-16'],
  ['next tuesday', '2026-03-17'], ['next sunday', '2026-03-22'], ['in 3 days', '2026-03-13'], ['in 2 weeks', '2026-03-24'],
  ['on 21 March', '2026-03-21'], ['Mar 2nd', '2027-03-02'], ['31 Feb', undefined],
])('understands “%s”', (words, due) => expect(read(`Call the bank ${words}`).due).toBe(due));

it('only uses a first name that belongs to one person', () => {
  expect(read('Send it to Sam')).toMatchObject({ who: undefined, title: 'Send it to Sam' });
  expect(read('Send it to Sam Okoro')).toMatchObject({ who: 'sam2', title: 'Send it' });
  expect(read('Book flights for me')).toMatchObject({ who: 'me', title: 'Book flights' });
});

it('leaves ordinary words alone', () => {
  for (const title of ['Update the monolith', 'Mail the todayshow team', 'Marchers list', 'Reply to Milos']) {
    expect(read(title)).toEqual({ title, tags: [], who: undefined, due: undefined });
  }
});

it('keeps words in the title when that part is ignored', () => {
  expect(read('Plan the Friday demo', new Set(['due'] as const))).toMatchObject({ title: 'Plan the Friday demo', due: undefined });
});
