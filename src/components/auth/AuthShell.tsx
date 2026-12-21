import Link from 'next/link';
import {
  SAMPLE_ABSENCES, SAMPLE_REQUEST, SAMPLE_TODAY, SAMPLE_WEEK_START, SAMPLE_WEEK_TASKS,
} from '@/components/landing/sampleWeek';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Wordmark } from '@/components/ui/Wordmark';
import { WeekStrip } from '@/components/week/WeekStrip';

/** Form on the left; on wide screens, a sample week runs off the right edge. */
export function AuthShell({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(26rem,1fr)_minmax(0,1.3fr)]">
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="WorkNest home"><Wordmark /></Link>
          <ThemeToggle className="-mr-2" />
        </header>
        <div className="mx-auto w-full max-w-sm flex-1 pt-12 pb-10 lg:pt-[14vh]">
          <h1 className="text-3xl">{title}</h1>
          {description && <p className="mt-2 text-ink-soft">{description}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </main>
      <div aria-hidden inert data-theme="dark" className="relative hidden flex-col justify-center gap-8 overflow-hidden bg-band pl-12 lg:flex">
        <p className="max-w-[18ch] font-display text-4xl leading-tight font-bold">Know who’s in, what’s due and who can help.</p>
        <WeekStrip
          className="theme-page w-[60rem] shrink-0 border-transparent"
          weekStart={SAMPLE_WEEK_START}
          today={SAMPLE_TODAY}
          tasks={SAMPLE_WEEK_TASKS}
          absences={[...SAMPLE_ABSENCES, SAMPLE_REQUEST]}
        />
      </div>
    </div>
  );
}

/** A plain page for signed-in steps outside any workspace. */
export function PlainShell({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-5">
        <Link href="/" aria-label="WorkNest home"><Wordmark /></Link>
        <div className="flex items-center gap-1"><ThemeToggle />{actions}</div>
      </header>
      <main className="mx-auto max-w-2xl px-5 pt-8 pb-16">{children}</main>
    </>
  );
}
