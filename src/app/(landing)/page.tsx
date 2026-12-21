import Link from 'next/link';
import { CalendarOff, ChartNoAxesColumn, FileText, Megaphone, MessageSquare, StickyNote } from 'lucide-react';
import { BoardDemo, EntryActions, HandoverDemo, QuickAddDemo, WeekDemo } from '@/components/landing/Demos';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Wordmark } from '@/components/ui/Wordmark';

const ALSO = [
  { icon: CalendarOff, name: 'Leave', text: 'Ask for days off and get an answer. The team sees names and dates; only managers see the reason.' },
  { icon: MessageSquare, name: 'Chat', text: 'Channels for the team and direct messages for two, next to the work they are about.' },
  { icon: FileText, name: 'Documents', text: 'Write notes and guides that save as you type. They stay private until you share them.' },
  { icon: Megaphone, name: 'Announcements', text: 'Post something once and everyone in the workspace is notified.' },
  { icon: ChartNoAxesColumn, name: 'Analytics', text: 'What was created, what got finished and when. Download the numbers as a CSV file.' },
  { icon: StickyNote, name: 'My notes', text: 'A place for your own notes that follows you between workspaces. Nobody else can open them.' },
];

const STEPS = [
  ['Name your workspace', 'Use your team or company name.'],
  ['Share the join code', 'Read it out, paste a link or send an email invitation.'],
  ['Add this week’s work', 'Give each task a person and a day. The week fills itself in.'],
];

const FOOTER = [
  { title: 'Product', links: [['The week', '#week'], ['Handover', '#handover'], ['Quick add', '#quick-add'], ['Task board', '#board'], ['Everything else', '#more']] },
  { title: 'Account', links: [['Sign in', '/login'], ['Create an account', '/register'], ['Your workspaces', '/workspaces']] },
];

const wrap = 'mx-auto max-w-6xl px-4 sm:px-8';

export default function LandingPage() {
  return (
    <>
      <div data-theme="dark" className="bg-band">
        <header className={`${wrap} flex items-center justify-between gap-3 py-4`}>
          <Wordmark compact />
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <EntryActions compact />
          </div>
        </header>
      </div>

      <main>
        <section id="week" data-theme="dark" className="bg-band">
          <div className={`${wrap} pt-12 pb-16 sm:pt-20 sm:pb-24`}>
          <h1 className="max-w-[14ch] text-[clamp(2.75rem,8vw,6rem)] leading-[0.95] tracking-[-0.04em]">
            See the whole week before it starts.
          </h1>
          <p className="mt-7 mb-12 max-w-[52ch] text-xl text-ink-soft">
            WorkNest puts your team’s tasks and time off on one page, so nobody plans a launch for the day half the team is away.
          </p>
          <WeekDemo />
          </div>
        </section>

        <section id="handover" className={`${wrap} scroll-mt-6 py-20`}>
          <h2 className="max-w-[20ch] text-4xl sm:text-5xl">Time off without loose ends</h2>
          <p className="mt-4 mb-8 max-w-[60ch] text-lg text-ink-soft">
            WorkNest spots work that falls due while someone is away, and shows who has room to take it.
          </p>
          <HandoverDemo />
        </section>

        <section id="quick-add" className="scroll-mt-6 bg-teal-wash">
          <div className={`${wrap} grid items-start gap-x-16 gap-y-8 py-20 lg:grid-cols-2`}>
            <div>
              <h2 className="max-w-[14ch] text-4xl sm:text-5xl">Write it the way you’d say it</h2>
              <p className="mt-4 max-w-[46ch] text-lg text-ink-soft">
                One line becomes a task with the right person, day and priority. Change the sentence and watch it follow.
              </p>
            </div>
            <QuickAddDemo />
          </div>
        </section>

        <section id="board" className={`${wrap} scroll-mt-6 py-20`}>
          <h2 className="max-w-[20ch] text-4xl sm:text-5xl">Every task has a person and a place</h2>
          <p className="mt-4 mb-8 max-w-[60ch] text-lg text-ink-soft">
            Drag a card to move it, or use its menu from the keyboard. This board is the real one, with a sample team in it.
          </p>
          <BoardDemo />
        </section>

        <section id="more" className="scroll-mt-6 border-y border-line bg-surface">
          <div className={`${wrap} py-20`}>
            <h2 className="text-4xl">The rest of the week is here too</h2>
            <dl className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {ALSO.map(({ icon: Icon, name, text }) => (
                <div key={name}>
                  <dt className="flex items-center gap-2.5 font-display text-xl font-bold"><Icon size={22} aria-hidden className="text-teal" />{name}</dt>
                  <dd className="mt-2 text-ink-soft">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={`${wrap} py-20`}>
          <h2 className="text-4xl">Set it up in three steps</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title}>
                <span aria-hidden className="font-display text-5xl font-bold text-teal">{i + 1}</span>
                <h3 className="mt-3 text-xl">{title}</h3>
                <p className="mt-1 text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <div data-theme="dark" className="bg-band">
        <section className={`${wrap} flex flex-wrap items-center justify-between gap-8 py-16`}>
          <h2 className="max-w-[18ch] text-4xl sm:text-5xl">Put next week on one page</h2>
          <EntryActions />
        </section>
        <footer className={`${wrap} pb-10`}>
          <div className="flex flex-wrap justify-between gap-x-16 gap-y-10 border-t border-line pt-10">
            <div className="max-w-[34ch]">
              <Wordmark />
              <p className="mt-3 text-ink-soft">Tasks, time off, chat and documents for your team, one week at a time.</p>
            </div>
            <div className="flex flex-wrap gap-x-16 gap-y-8">
              {FOOTER.map(({ title, links }) => (
                <nav key={title} aria-label={title}>
                  <h2 className="text-base">{title}</h2>
                  <ul className="mt-3 space-y-2">
                    {links.map(([label, href]) => (
                      <li key={href}><Link href={href} className="text-ink-soft hover:text-ink hover:underline">{label}</Link></li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
          <p className="mt-10 text-sm text-ink-soft">© {new Date().getFullYear()} WorkNest</p>
        </footer>
      </div>
    </>
  );
}
