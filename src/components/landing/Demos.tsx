'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Board } from '@/components/tasks/Board';
import { Button } from '@/components/ui/Button';
import { WeekStrip } from '@/components/week/WeekStrip';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import {
  SAMPLE_ABSENCES, SAMPLE_BOARD, SAMPLE_REQUEST, SAMPLE_TODAY, SAMPLE_WEEK_START, SAMPLE_WEEK_TASKS,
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
        weekStart={SAMPLE_WEEK_START}
        today={SAMPLE_TODAY}
        tasks={SAMPLE_WEEK_TASKS}
        absences={approved ? [...SAMPLE_ABSENCES, SAMPLE_REQUEST] : SAMPLE_ABSENCES}
      />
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
