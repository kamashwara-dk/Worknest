'use client';

import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { Board } from '@/components/tasks/Board';
import { Button } from '@/components/ui/Button';
import { WeekStrip } from '@/components/week/WeekStrip';
import { createClient } from '@/lib/supabase/client';
import { WorkloadGrid } from '@/components/plan/WorkloadGrid';
import { parseQuickTask } from '@/lib/quickAdd';
import { cn, formatDay, PRIORITY_LABEL } from '@/lib/utils';
import {
  SAMPLE_ABSENCES, SAMPLE_BOARD, SAMPLE_REQUEST, SAMPLE_TODAY, SAMPLE_WEEK_START, SAMPLE_WEEK_TASKS, SAMPLE_WORKLOAD,
} from './sampleWeek';

/** Approving the request draws the absence across the week, as it does in the product. */
export function WeekDemo() {
  const [approved, setApproved] = useState(false);
  return (
    <div>
      <div className="mb-3 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        <p className="text-lg">
          {approved
            ? 'Meera’s days off are on the week, where everyone can see them.'
            : 'Meera has asked for Thursday and Friday off.'}
        </p>
        <Button variant={approved ? 'secondary' : 'primary'} onClick={() => setApproved((a) => !a)}>
          {approved ? 'Undo' : 'Approve leave'}
        </Button>
      </div>
      <WeekStrip
        className="theme-page border-transparent"
        weekStart={SAMPLE_WEEK_START}
        today={SAMPLE_TODAY}
        tasks={SAMPLE_WEEK_TASKS}
        absences={approved ? [...SAMPLE_ABSENCES, SAMPLE_REQUEST] : SAMPLE_ABSENCES}
      />
    </div>
  );
}

/** Handing over moves Meera's two tasks to the people with the least on, as it does in the product. */
export function HandoverDemo() {
  const [done, setDone] = useState(false);
  const data = done
    ? { ...SAMPLE_WORKLOAD, tasks: SAMPLE_WORKLOAD.tasks.map((t) => (t.id === 'l7' || t.id === 'l8' ? { ...t, assigneeId: 'p4' } : t)) }
    : SAMPLE_WORKLOAD;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        <p className="text-lg">
          {done ? 'Jonas had the most room, so he has both.' : 'Meera is away with two tasks due.'}
        </p>
        <Button variant={done ? 'secondary' : 'primary'} onClick={() => setDone((d) => !d)}>
          {done ? 'Take them back' : 'Hand them over'}
        </Button>
      </div>
      <WorkloadGrid data={data} weekStart={SAMPLE_WEEK_START} today={SAMPLE_TODAY} />
    </div>
  );
}

const EXAMPLES = [
  'Send the invoices to Tomás Friday urgent',
  'Call the printer tomorrow #events',
  'Review the contract with Meera on 20 March',
];

/** The same reader the app uses. */
export function QuickAddDemo() {
  const [text, setText] = useState(EXAMPLES[0]);
  const task = parseQuickTask(text, SAMPLE_WORKLOAD.people, SAMPLE_TODAY);
  const facts = [
    ['Who', task.assignee?.name], ['Due', task.dueDate && formatDay(task.dueDate, { weekday: 'long', day: 'numeric', month: 'long' })],
    ['Priority', task.priority && PRIORITY_LABEL[task.priority]], ['Tags', task.tags.join(', ')],
  ].filter(([, value]) => value);
  return (
    <div>
      <label htmlFor="quick-demo" className="mb-1.5 block font-semibold">Type a task</label>
      <input
        id="quick-demo"
        value={text}
        maxLength={200}
        onChange={(e) => setText(e.target.value)}
        className="h-12 w-full rounded-md border border-line-strong bg-surface px-4 shadow-card"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.slice(1).map((example) => (
          <Button key={example} size="sm" variant="secondary" className="h-auto min-h-8 py-1 text-left whitespace-normal" onClick={() => setText(example)}>{example}</Button>
        ))}
      </div>
      <div className="mt-5 min-h-44 rounded-lg border border-line bg-surface p-5 shadow-lift" aria-live="polite">
        <p className="font-display text-xl font-bold break-words">{task.title || 'Your task'}</p>
        <dl className="mt-3 grid grid-cols-[5rem_minmax(0,1fr)] gap-y-1.5">
          {facts.map(([label, value]) => (
            <Fragment key={label as string}><dt className="text-ink-soft">{label as string}</dt><dd className="break-words">{value as string}</dd></Fragment>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function BoardDemo() {
  const [tasks, setTasks] = useState(SAMPLE_BOARD);
  return (
    <Board
      tasks={tasks}
      onMove={(task, status) => setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, status } : t)))}
    />
  );
}

/** Someone already signed in goes to their workspaces instead of being asked to join. */
export function EntryActions({ compact }: { compact?: boolean }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void createClient().auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  const size = compact ? 'md' : 'lg';
  if (signedIn) {
    return <Button asChild size={size}><Link href="/workspaces">Open your workspaces</Link></Button>;
  }
  return (
    <div className={cn('flex flex-wrap', compact ? 'justify-end sm:gap-2' : 'gap-2')}>
      <Button asChild size={size} variant={compact ? 'quiet' : 'secondary'} className={compact ? 'px-2.5 sm:px-4' : 'order-2'}>
        <Link href="/login">Sign in</Link>
      </Button>
      <Button asChild size={size}><Link href="/register">Create an account</Link></Button>
    </div>
  );
}
