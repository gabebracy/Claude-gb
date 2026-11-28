-- MindChuk sync schema. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run.

create table if not exists public.tags (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  keyword     text not null,
  color       text not null,
  parent_id   uuid,
  updated_at  bigint not null,            -- client clock (ms); last-write-wins
  deleted_at  bigint,                     -- soft delete so other devices learn about it
  synced_at   timestamptz not null default now()  -- server clock; devices pull by this
);

create table if not exists public.notes (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text        text not null,
  created_at  bigint not null,
  updated_at  bigint not null,
  tag_ids     uuid[] not null default '{}',
  pinned      boolean not null default false,
  archived    boolean not null default false,
  done        boolean not null default false,
  remind_at   bigint,
  repeat      jsonb,
  deleted_at  bigint,
  synced_at   timestamptz not null default now()
);

create index if not exists notes_user_synced on public.notes (user_id, synced_at);
create index if not exists tags_user_synced  on public.tags  (user_id, synced_at);

-- Stamp synced_at on the server, and silently ignore a write that is older than what is stored
-- (an offline device reconnecting must not overwrite newer edits). Also pin user_id on update.
create or replace function public.mc_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then
      return null;
    end if;
    new.user_id := old.user_id;
  end if;
  new.synced_at := now();
  return new;
end $$;

drop trigger if exists notes_guard on public.notes;
create trigger notes_guard before insert or update on public.notes
  for each row execute function public.mc_guard();
drop trigger if exists tags_guard on public.tags;
create trigger tags_guard before insert or update on public.tags
  for each row execute function public.mc_guard();

-- Row-level security: you can only ever see or touch your own rows.
alter table public.notes enable row level security;
alter table public.tags  enable row level security;

drop policy if exists "own notes" on public.notes;
create policy "own notes" on public.notes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own tags" on public.tags;
create policy "own tags" on public.tags for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Table privileges. Newer Supabase projects do not grant these automatically, and without them every
-- request fails with "permission denied". RLS above still limits each user to their own rows.
grant select, insert, update, delete on public.notes, public.tags to authenticated;

-- No access at all for signed-out visitors.
revoke all on public.notes, public.tags from anon;

-- Live updates between devices.
do $$ begin
  alter publication supabase_realtime add table public.notes;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.tags;
exception when duplicate_object then null; end $$;
