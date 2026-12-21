'use client';

import { useState } from 'react';
import { Hash, Lock, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Count } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Checkbox, Field, Input, SearchInput } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Page';
import { trpc } from '@/lib/trpc/client';
import { cn, isManagerRole } from '@/lib/utils';
import { useChatStore } from '@/store/useChatStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

export interface ThreadRef {
  kind: 'channel' | 'dm';
  id: string;
}

const rowClass = (active: boolean) =>
  cn(
    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-sunken',
    active && 'bg-teal-wash font-semibold hover:bg-teal-wash'
  );

export function ThreadList({ active, onSelect }: { active: ThreadRef | null; onSelect: (thread: ThreadRef) => void }) {
  const channels = trpc.chat.channels.list.useQuery();
  const conversations = trpc.chat.dm.conversations.useQuery();
  const { unread, onlineUserIds } = useChatStore();
  const isManager = isManagerRole(useWorkspaceStore((s) => s.workspaceRole));
  const [dialog, setDialog] = useState<'channel' | 'message' | null>(null);

  return (
    <nav aria-label="Conversations" className="h-full space-y-6 overflow-y-auto p-3">
      <section>
        <div className="flex h-9 items-center justify-between pl-2.5">
          <h2 className="text-base">Channels</h2>
          {isManager && (
            <IconButton label="New channel" size="icon-sm" onClick={() => setDialog('channel')}><Plus size={16} /></IconButton>
          )}
        </div>
        {channels.isLoading && <Skeleton className="h-9" />}
        {channels.isError && <p className="px-2.5 text-red">Channels didn’t load.</p>}
        <ul>
          {channels.data?.map((channel) => {
            const isActive = active?.id === channel.id;
            return (
              <li key={channel.id}>
                <button
                  type="button"
                  aria-current={isActive || undefined}
                  onClick={() => onSelect({ kind: 'channel', id: channel.id })}
                  className={rowClass(isActive)}
                >
                  {channel.isPrivate ? <Lock size={16} aria-label="Private" className="shrink-0" /> : <Hash size={16} aria-hidden className="shrink-0 text-ink-soft" />}
                  <span className="min-w-0 flex-1 truncate">{channel.name}</span>
                  <Count value={unread[channel.id] ?? 0} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <div className="flex h-9 items-center justify-between pl-2.5">
          <h2 className="text-base">Direct messages</h2>
          <IconButton label="New message" size="icon-sm" onClick={() => setDialog('message')}><Plus size={16} /></IconButton>
        </div>
        {conversations.isLoading && <Skeleton className="h-11" />}
        {conversations.data?.length === 0 && <p className="px-2.5 text-[0.9375rem] text-ink-soft">No conversations yet.</p>}
        <ul>
          {conversations.data?.map((conversation) => {
            const isActive = active?.id === conversation.id;
            return (
              <li key={conversation.id}>
                <button
                  type="button"
                  aria-current={isActive || undefined}
                  onClick={() => onSelect({ kind: 'dm', id: conversation.id })}
                  className={rowClass(isActive)}
                >
                  <Avatar name={conversation.other.name} src={conversation.other.avatar} online={onlineUserIds.has(conversation.other.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{conversation.other.name}</span>
                    {conversation.lastMessage && (
                      <span className="block truncate text-sm font-normal text-ink-soft">{conversation.lastMessage.content}</span>
                    )}
                  </span>
                  <Count value={unread[conversation.id] ?? 0} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Dialog open={dialog === 'channel'} onOpenChange={() => setDialog(null)} title="New channel" className="max-w-md">
        <ChannelForm onDone={(id) => { setDialog(null); if (id) onSelect({ kind: 'channel', id }); }} />
      </Dialog>
      <Dialog open={dialog === 'message'} onOpenChange={() => setDialog(null)} title="New message" className="max-w-md">
        <PersonPicker onDone={(id) => { setDialog(null); onSelect({ kind: 'dm', id }); }} />
      </Dialog>
    </nav>
  );
}

function ChannelForm({ onDone }: { onDone: (id?: string) => void }) {
  const utils = trpc.useUtils();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string>();

  const create = trpc.chat.channels.create.useMutation({
    onSuccess: (channel) => {
      utils.chat.channels.list.setData(undefined, (list) =>
        list && [...list, { ...channel, _count: { messages: 0 } }]);
      void utils.chat.channels.list.invalidate();
      toast.success(`Created #${channel.name}`);
      onDone(channel.id);
    },
    onError: (e) => setError(e.data?.code === 'CONFLICT' ? e.message : 'The channel was not created. Try again.'),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!/^[\p{L}\p{N}][\p{L}\p{N}-]{0,49}$/u.test(name)) return setError('Use letters, numbers and hyphens');
        create.mutate({ name, description: description.trim() || undefined, isPrivate });
      }}
    >
      <Field label="Name" error={error} hint="Lowercase, with hyphens for spaces">
        {(field) => (
          <Input
            {...field}
            autoFocus
            maxLength={50}
            value={name}
            onChange={(e) => { setName(e.target.value.toLowerCase().replace(/\s+/g, '-')); setError(undefined); }}
          />
        )}
      </Field>
      <Field label="What it is for">
        {(field) => <Input {...field} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </Field>
      <Checkbox label="Only managers, admins and the owner can see it" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onDone()}>Cancel</Button>
        <Button type="submit" loading={create.isPending}>Create channel</Button>
      </div>
    </form>
  );
}

function PersonPicker({ onDone }: { onDone: (conversationId: string) => void }) {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState('');
  const { data: members } = trpc.users.list.useQuery();
  const { data: me } = trpc.users.me.useQuery();
  const onlineUserIds = useChatStore((s) => s.onlineUserIds);
  const start = trpc.chat.dm.getOrCreate.useMutation({
    onSuccess: async (conversation) => { await utils.chat.dm.conversations.invalidate(); onDone(conversation.id); },
    onError: (e) => toast.error(e.message),
  });

  const people = (members ?? []).filter((m) => m.id !== me?.id && m.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <SearchInput label="Find someone" autoFocus value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="mt-2 max-h-80 overflow-y-auto">
        {people.map((person) => (
          <li key={person.id}>
            <button type="button" disabled={start.isPending} onClick={() => start.mutate({ otherUserId: person.id })} className={rowClass(false)}>
              <Avatar name={person.name} src={person.avatar} online={onlineUserIds.has(person.id)} />
              <span className="min-w-0 truncate">{person.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {members && people.length === 0 && (
        <p className="mt-3 text-ink-soft">
          {members.length <= 1 ? 'Nobody else has joined this workspace yet.' : 'Nobody has that name.'}
        </p>
      )}
    </>
  );
}
