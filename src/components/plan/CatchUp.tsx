'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { formatDayRange, todayAsDay } from '@/lib/utils';

const KEY = 'worknest-caught-up';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function Group({ label, items }: { label: string; items: { id: string; title: string; href: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-base"><span className="mr-1.5 text-2xl text-teal tabular-nums">{items.length}</span>{label}</h3>
      <ul className="mt-1 space-y-1">
        {items.slice(0, 3).map((item) => (
          <li key={item.id}><Link href={item.href} className="break-words hover:underline">{item.title}</Link></li>
        ))}
      </ul>
      {items.length > 3 && <p className="text-sm text-ink-soft">and {items.length - 3} more</p>}
    </div>
  );
}

/** For a week after time off: what happened while you were away. */
export function CatchUp({ base }: { base: string }) {
  const today = useMemo(() => todayAsDay(), []);
  const { data } = trpc.plan.catchUp.useQuery({ today }, { staleTime: 10 * 60_000 });
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (!data || dismissed === data.leave.id || read() === data.leave.id) return null;

  const task = (t: { id: string; title: string }) => ({ ...t, href: `${base}/tasks?task=${t.id}` });
  return (
    <Panel aria-labelledby="catch-up" className="mt-6 p-5">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h2 id="catch-up" className="text-xl">While you were away</h2>
          <p className="text-ink-soft">{formatDayRange(data.leave.startDate, data.leave.endDate)}</p>
        </div>
        <IconButton
          label="Dismiss"
          size="icon-sm"
          onClick={() => {
            try { localStorage.setItem(KEY, data.leave.id); } catch { /* Private browsing: it returns on the next visit. */ }
            setDismissed(data.leave.id);
          }}
        >
          <X size={18} />
        </IconButton>
      </div>
      <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Group label="given to you" items={data.assigned.map(task)} />
        <Group label="finished" items={data.finished.map(task)} />
        <Group label="announced" items={data.announcements.map((a) => ({ ...a, href: `${base}/announcements` }))} />
        {data.messages > 0 && (
          <div>
            <h3 className="text-base"><span className="mr-1.5 text-2xl text-teal tabular-nums">{data.messages}</span>in channels</h3>
            <Link href={`${base}/chat`} className="text-teal underline">Read the messages</Link>
          </div>
        )}
      </div>
    </Panel>
  );
}
