'use client';

import { useDeferredValue, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { FileText, Moon, Plus, Search, SquareCheck, Sun } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { useTheme } from '@/hooks/useTheme';
import { trpc } from '@/lib/trpc/client';
import { STATUS_LABEL } from '@/lib/utils';
import { useUIStore } from '@/store/useUIStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { personalNav, workspaceNav } from './nav';

const groupClass =
  '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:text-ink-soft';

function Item({ children, ...props }: React.ComponentProps<typeof Command.Item>) {
  return (
    <Command.Item
      className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 data-[selected=true]:bg-teal-wash"
      {...props}
    >
      {children}
    </Command.Item>
  );
}

function Palette({ slug, close }: { slug: string; close: () => void }) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.trim());
  const searching = q.length >= 2;

  const { data, isFetching } = trpc.search.all.useQuery(
    { q },
    { enabled: searching, placeholderData: (previous) => previous }
  );
  const results = searching ? data : undefined;

  const go = (href: string) => {
    router.push(href);
    close();
  };

  // The server already filtered its results; only the fixed entries are matched here.
  const matches = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase());
  const pages = [...workspaceNav(slug).flatMap((g) => g.links), ...personalNav].filter((p) => matches(p.label));
  const themeLabel = theme === 'dark' ? 'Use light theme' : 'Use dark theme';

  return (
    <Command shouldFilter={false} label="Search or jump to" loop>
      <div className="flex items-center gap-2.5 border-b border-line px-4">
        <Search size={18} aria-hidden className="shrink-0 text-ink-soft" />
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Search tasks, documents and people"
          className="h-13 w-full bg-transparent text-base outline-none"
        />
      </div>
      <Command.List className="max-h-[min(24rem,60vh)] overflow-y-auto p-2">
        <Command.Empty className="px-2.5 py-6 text-ink-soft">
          {isFetching && searching ? 'Searching' : 'Nothing matches that. Try a shorter word.'}
        </Command.Empty>

        {!!results?.tasks.length && (
          <Command.Group heading="Tasks" className={groupClass}>
            {results.tasks.map((task) => (
              <Item key={task.id} value={`task-${task.id}`} onSelect={() => go(`/w/${slug}/tasks?task=${task.id}`)}>
                <SquareCheck size={18} aria-hidden className="shrink-0 text-ink-soft" />
                <span className="min-w-0 flex-1 truncate">{task.title}</span>
                <span className="text-sm text-ink-soft">{STATUS_LABEL[task.status]}</span>
              </Item>
            ))}
          </Command.Group>
        )}
        {!!results?.documents.length && (
          <Command.Group heading="Documents" className={groupClass}>
            {results.documents.map((doc) => (
              <Item key={doc.id} value={`doc-${doc.id}`} onSelect={() => go(`/w/${slug}/documents/${doc.id}`)}>
                <FileText size={18} aria-hidden className="shrink-0 text-ink-soft" />
                <span className="truncate">{doc.title}</span>
              </Item>
            ))}
          </Command.Group>
        )}
        {!!results?.people.length && (
          <Command.Group heading="People" className={groupClass}>
            {results.people.map((person) => (
              <Item key={person.id} value={`person-${person.id}`} onSelect={() => go(`/w/${slug}/team?person=${person.id}`)}>
                <Avatar name={person.name} src={person.avatar} size="xs" />
                <span className="truncate">{person.name}</span>
                {person.designation && <span className="truncate text-sm text-ink-soft">{person.designation}</span>}
              </Item>
            ))}
          </Command.Group>
        )}

        {pages.length > 0 && (
          <Command.Group heading="Go to" className={groupClass}>
            {pages.map((page) => (
              <Item key={page.href} value={page.href} onSelect={() => go(page.href)}>
                <page.icon size={18} aria-hidden className="shrink-0 text-ink-soft" />
                {page.label}
              </Item>
            ))}
          </Command.Group>
        )}

        {(matches('New task') || matches(themeLabel)) && (
          <Command.Group heading="Actions" className={groupClass}>
            {matches('New task') && (
              <Item value="new-task" onSelect={() => go(`/w/${slug}/tasks?new=1`)}>
                <Plus size={18} aria-hidden className="text-ink-soft" /> New task
              </Item>
            )}
            {matches(themeLabel) && (
              <Item value="theme" onSelect={() => { toggleTheme(); close(); }}>
                {theme === 'dark'
                  ? <Sun size={18} aria-hidden className="text-ink-soft" />
                  : <Moon size={18} aria-hidden className="text-ink-soft" />}
                {themeLabel}
              </Item>
            )}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen } = useUIStore();
  const slug = useWorkspaceStore((s) => s.workspaceSlug);
  if (!slug) return null;

  return (
    <Dialog.Root open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim animate-fade" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-4 top-[12vh] z-50 mx-auto max-w-xl overflow-hidden rounded-lg border border-line bg-surface shadow-xl animate-pop focus:outline-none"
        >
          <Dialog.Title className="sr-only">Search or jump to</Dialog.Title>
          <Palette slug={slug} close={() => setCommandPaletteOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
