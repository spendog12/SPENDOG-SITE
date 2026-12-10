-- Guest comments for journal entries and projects.
-- Run this once in the Supabase SQL Editor for this site.

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.comments(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'project')),
  target_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.comments
  add column if not exists parent_id uuid references public.comments(id) on delete cascade,
  add column if not exists is_admin boolean not null default false;

create index if not exists comments_target_created_idx
  on public.comments (target_type, target_id, created_at);
create index if not exists comments_parent_created_idx
  on public.comments (parent_id, created_at);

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
    and is_admin = false
    and char_length(btrim(name)) between 1 and 60
    and char_length(btrim(content)) between 1 and 2000
    and (
      parent_id is null
      or exists (
        select 1 from public.comments as root_comment
        where root_comment.id = comments.parent_id
          and root_comment.parent_id is null
          and root_comment.target_type = comments.target_type
          and root_comment.target_id = comments.target_id
      )
    )
  );
