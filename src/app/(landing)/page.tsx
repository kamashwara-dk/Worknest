import Image from 'next/image';
import Link from 'next/link';
import { BoardDemo, EntryActions, WeekDemo } from '@/components/landing/Demos';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Wordmark } from '@/components/ui/Wordmark';

const ALSO = [
  ['Leave', 'Ask for days off and get an answer. The team sees names and dates; only managers see the reason.'],
  ['Chat', 'Channels for the team and direct messages for two, next to the work they are about.'],
  ['Documents', 'Write notes and guides that save as you type. They stay private until you share them.'],
  ['Announcements', 'Post something once and everyone in the workspace is notified.'],
  ['Analytics', 'What was created, what got finished and when. Download the numbers as a CSV file.'],
  ['My notes', 'A place for your own notes that follows you between workspaces. Nobody else can open them.'],
];

const STEPS = [
  ['Name your workspace', 'Use your team or company name.'],
  ['Share the join code', 'Read it out, paste a link or send an email invitation.'],
  ['Add this week’s work', 'Give each task a person and a day. The week fills itself in.'],
];

export default function LandingPage() {
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Wordmark compact />
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <EntryActions compact />
        </div>
      </header>

      <main>
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <section className="pt-10 pb-16 sm:pt-16">
            <h1 className="max-w-[14ch] text-[clamp(2.75rem,7vw,5rem)] leading-[0.98] tracking-[-0.035em]">
              See the whole week before it starts.
            </h1>
            <p className="mt-6 mb-10 max-w-[52ch] text-xl text-ink-soft">
              WorkNest puts your team’s tasks and time off on one page, so nobody plans a launch for the day half the team is away.
            </p>
            <WeekDemo />
          </section>
        </div>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
            <h2 className="text-3xl">Every task has a person and a place</h2>
            <p className="mt-2 mb-8 max-w-[60ch] text-lg text-ink-soft">
              Drag a card to move it, or use its menu from the keyboard. This board is the real one, with a sample team in it.
            </p>
            <BoardDemo />
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <section className="grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <h2 className="text-3xl">The rest of the week is here too</h2>
            <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {ALSO.map(([name, text]) => (
                <div key={name}>
                  <dt className="font-display text-lg font-bold">{name}</dt>
                  <dd className="mt-1">{text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="border-t border-line py-16">
            <h2 className="text-3xl">Set it up in three steps</h2>
            <ol className="mt-8 mb-10 grid gap-8 sm:grid-cols-3">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="border-t-[3px] border-teal pt-4">
                  <h3 className="text-lg">{i + 1}. {title}</h3>
                  <p className="mt-1">{text}</p>
                </li>
              ))}
            </ol>
            <EntryActions />
          </section>
        </div>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-5 px-4 py-10 sm:px-8">
          <Image src="/profile.png" alt="" width={64} height={64} className="size-16 rounded-lg object-cover" />
          <div className="min-w-60 flex-1">
            <p className="font-display text-lg font-bold">Built by Kamashwara D K</p>
            <p className="max-w-[56ch] text-ink-soft">
              Full-stack developer. If you find WorkNest useful, have feedback or want to work together, get in touch.
            </p>
          </div>
          <ul className="flex flex-wrap gap-5">
            <li><a href="https://github.com/kamashwara-dk" target="_blank" rel="noopener noreferrer" className="text-teal underline">GitHub</a></li>
            <li><a href="https://linkedin.com/in/kamashwara-dk" target="_blank" rel="noopener noreferrer" className="text-teal underline">LinkedIn</a></li>
            <li><Link href="/login" className="text-teal underline">Sign in</Link></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
