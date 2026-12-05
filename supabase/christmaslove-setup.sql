-- SPENDOG / CHRISTMASLOVE
-- Replace YOUR-SUPABASE-USER-UUID with the UID of your existing admin account.
-- Run this once in Supabase SQL Editor.

create table if not exists public.christmaslove_content (
  id integer primary key check (id = 1),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.christmaslove_content enable row level security;

grant select on public.christmaslove_content to anon, authenticated;
grant insert, update, delete on public.christmaslove_content to authenticated;

drop policy if exists "Public can read Christmaslove letter" on public.christmaslove_content;
create policy "Public can read Christmaslove letter"
on public.christmaslove_content for select to anon, authenticated
using (id = 1);

drop policy if exists "Christmaslove admin manages letter" on public.christmaslove_content;
create policy "Christmaslove admin manages letter"
on public.christmaslove_content for all to authenticated
using (auth.uid() = 'YOUR-SUPABASE-USER-UUID'::uuid)
with check (auth.uid() = 'YOUR-SUPABASE-USER-UUID'::uuid);
