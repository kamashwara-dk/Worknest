-- Turns on live chat and notifications, row-level security, profile photo storage, and
-- indexes. Run once in the Supabase SQL editor. Running it again is safe.
--
-- It only adds things: no column, row or existing object is changed or removed. The app's
-- own database role owns the tables, so Prisma is not affected by row-level security.

begin;

-- ── Row-level security on every table ───────────────────────────────────────
-- Browsers reach tables only through the policies below; everything else goes through the API.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ── What a signed-in browser may read, for realtime ─────────────────────────
-- These run as their owner so that the policies can look at tables the browser cannot.

create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

create or replace function app_private.current_user_id() returns text
language sql stable security definer set search_path = '' as $$
  select id from public."User" where "supabaseId" = auth.uid()::text
$$;

create or replace function app_private.can_read_message(channel text, conversation text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when channel is not null then exists (
      select 1
      from public."Channel" c
      join public."Membership" m on m."workspaceId" = c."workspaceId"
      where c.id = channel
        and m."userId" = app_private.current_user_id()
        and (not c."isPrivate" or m.role <> 'MEMBER')
    )
    else exists (
      select 1
      from public."Conversation" d
      join public."Membership" m on m."workspaceId" = d."workspaceId"
      where d.id = conversation
        and m."userId" = app_private.current_user_id()
        and app_private.current_user_id() in (d."memberOneId", d."memberTwoId")
    )
  end
$$;

revoke all on all functions in schema app_private from public;
grant execute on all functions in schema app_private to authenticated;

grant usage on schema public to authenticated;
grant select on public."Message", public."Notification" to authenticated;

drop policy if exists "Read messages in your threads" on public."Message";
create policy "Read messages in your threads" on public."Message"
  for select to authenticated using (app_private.can_read_message("channelId", "conversationId"));

drop policy if exists "Read your notifications" on public."Notification";
create policy "Read your notifications" on public."Notification"
  for select to authenticated using ("userId" = (select app_private.current_user_id()));

do $$
declare t text;
begin
  foreach t in array array['Message', 'Notification'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ── Profile photos ──────────────────────────────────────────────────────────
-- Anyone can view a photo by its address. People can only write their own: avatars/<auth id>.<ext>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "Manage your own photo" on storage.objects;
create policy "Manage your own photo" on storage.objects
  for all to authenticated
  using (bucket_id = 'avatars' and name like 'avatars/' || auth.uid()::text || '.%')
  with check (bucket_id = 'avatars' and name like 'avatars/' || auth.uid()::text || '.%');

-- ── Indexes for the lookups each screen makes ───────────────────────────────

create index if not exists "Membership_workspaceId_idx" on public."Membership" ("workspaceId");
create index if not exists "Task_workspaceId_dueDate_idx" on public."Task" ("workspaceId", "dueDate");
create index if not exists "Task_assigneeId_idx" on public."Task" ("assigneeId");
create index if not exists "LeaveRequest_workspaceId_startDate_idx" on public."LeaveRequest" ("workspaceId", "startDate");
create index if not exists "Message_channelId_createdAt_idx" on public."Message" ("channelId", "createdAt");
create index if not exists "Message_conversationId_createdAt_idx" on public."Message" ("conversationId", "createdAt");
create index if not exists "Document_workspaceId_updatedAt_idx" on public."Document" ("workspaceId", "updatedAt");
create index if not exists "Announcement_workspaceId_createdAt_idx" on public."Announcement" ("workspaceId", "createdAt");
create index if not exists "Notification_userId_workspaceId_createdAt_idx" on public."Notification" ("userId", "workspaceId", "createdAt");
create index if not exists "Note_userId_idx" on public."Note" ("userId");

commit;
