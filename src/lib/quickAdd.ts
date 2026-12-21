import type { Priority } from '@/types';
import { addDays } from './utils';

export interface QuickPerson { id: string; name: string }
export type QuickPart = 'due' | 'assignee' | 'priority' | 'tags';
export interface QuickTask {
  title: string;
  dueDate?: Date;
  assignee?: QuickPerson;
  priority?: Priority;
  tags: string[];
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const START = '(?<=^|\\s)';
const END = '(?=$|[\\s,.!])';
const LEAD = '(?:(?:by|on|due|before)\\s+)?';

const words = (pattern: string) => new RegExp(`${START}${pattern}${END}`, 'iu');
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function onDate(day: number, month: number, today: Date): Date | null {
  const make = (year: number) => new Date(Date.UTC(year, month, day));
  const date = make(today.getUTCFullYear());
  if (date.getUTCMonth() !== month) return null; // 31 February
  return date < today ? make(today.getUTCFullYear() + 1) : date;
}

const DATE_RULES: [RegExp, (m: RegExpMatchArray, today: Date) => Date | null][] = [
  [words(`${LEAD}today`), (_m, today) => today],
  [words(`${LEAD}tomorrow`), (_m, today) => addDays(today, 1)],
  [words('in (\\d{1,3}) days?'), (m, today) => addDays(today, Number(m[1]))],
  [words('in (\\d{1,2}) weeks?'), (m, today) => addDays(today, Number(m[1]) * 7)],
  [words(`${LEAD}(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}`), (m, today) => onDate(Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()), today)],
  [words(`${LEAD}${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?`), (m, today) => onDate(Number(m[2]), MONTHS.indexOf(m[1].toLowerCase()), today)],
  // "Monday" is the next Monday, today included; "next Monday" is always in the following week.
  [words(`${LEAD}(next\\s+)?(${DAYS.join('|')})`), (m, today) => {
    const target = DAYS.indexOf(m[2].toLowerCase());
    if (m[1]) {
      const nextMonday = addDays(today, 7 - ((today.getUTCDay() + 6) % 7));
      return addDays(nextMonday, (target + 6) % 7);
    }
    return addDays(today, (target - today.getUTCDay() + 7) % 7);
  }],
];

const PRIORITY_RULES: [RegExp, Priority][] = [
  [words('(?:urgent|asap)'), 'URGENT'],
  [words('high priority'), 'HIGH'],
  [words('medium priority'), 'MEDIUM'],
  [words('low priority'), 'LOW'],
];

/**
 * Reads "Send the invoices to Milo Friday urgent #finance" as a task. A part listed in
 * `ignore` stays in the title, for when the words were meant literally.
 */
export function parseQuickTask(
  text: string, people: QuickPerson[], today: Date, meId?: string, ignore: ReadonlySet<QuickPart> = new Set(),
): QuickTask {
  let rest = text;
  const take = (match: RegExpMatchArray) => {
    rest = `${rest.slice(0, match.index)} ${rest.slice(match.index! + match[0].length)}`;
  };
  const result: QuickTask = { title: '', tags: [] };

  if (!ignore.has('tags')) {
    for (let m; (m = rest.match(/(?<=^|\s)#([\p{L}\p{N}][\p{L}\p{N}_-]{0,39})/u)); take(m)) {
      if (!result.tags.includes(m[1])) result.tags.push(m[1]);
    }
  }

  if (!ignore.has('assignee')) {
    const firstName = (p: QuickPerson) => p.name.trim().split(/\s+/)[0];
    const names = people.flatMap((p) => {
      // A first name only counts when one person has it.
      const alone = people.filter((o) => firstName(o).toLowerCase() === firstName(p).toLowerCase()).length === 1;
      return alone ? [[p.name, p], [firstName(p), p]] as const : [[p.name, p]] as const;
    }).filter(([name]) => name.trim()).sort((a, b) => b[0].length - a[0].length);
    const me = people.find((p) => p.id === meId);
    for (const [name, p] of [...names, ...(me ? [['me', me] as const] : [])]) {
      const match = rest.match(words(`(?:@|(?:to|for|with)\\s+@?)${escape(name)}`));
      if (match) { result.assignee = p; take(match); break; }
    }
  }

  if (!ignore.has('due')) {
    for (const [rule, read] of DATE_RULES) {
      const match = rest.match(rule);
      const date = match && read(match, today);
      if (match && date) { result.dueDate = date; take(match); break; }
    }
  }

  if (!ignore.has('priority')) {
    for (const [rule, priority] of PRIORITY_RULES) {
      const match = rest.match(rule);
      if (match) { result.priority = priority; take(match); break; }
    }
  }

  result.title = rest.replace(/\s+/g, ' ').replace(/\s+([,.!])/g, '$1').replace(/^[\s,]+|[\s,]+$/g, '');
  return result;
}
