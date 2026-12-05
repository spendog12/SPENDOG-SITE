-- Guest comments for journal entries and projects.
-- Run this once in the Supabase SQL Editor for this site.

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'project')),
  target_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists comments_target_created_idx
  on public.comments (target_type, target_id, created_at);

alter table public.comments enable row level security;
grant select, insert on public.comments to anon, authenticated;

drop policy if exists "Anyone can read comments" on public.comments;
create policy "Anyone can read comments" on public.comments
  for select to anon, authenticated using (true);

drop policy if exists "Guests can add comments" on public.comments;
create policy "Guests can add comments" on public.comments
  for insert to anon, authenticated
  with check (
    target_type in ('post', 'project')
    and char_length(btrim(name)) between 1 and 60
    and char_length(btrim(content)) between 1 and 2000
  );
