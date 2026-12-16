-- Public anonymous Tamsen comments with one-level nested replies.
-- Replace YOUR-ADMIN-USER-UUID with the same existing Supabase admin UUID used by the CMS.
-- Run this once in Supabase SQL Editor. Only that admin UUID can delete comments.

create table if not exists public.tamsen_comments (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.tamsen_comments(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists tamsen_comments_parent_created_idx
  on public.tamsen_comments (parent_id, created_at);

alter table public.tamsen_comments enable row level security;
grant select, insert on public.tamsen_comments to anon, authenticated;
grant delete on public.tamsen_comments to authenticated;

drop policy if exists "Anyone reads Tamsen comments" on public.tamsen_comments;
create policy "Anyone reads Tamsen comments" on public.tamsen_comments
  for select to anon, authenticated using (true);

drop policy if exists "Anyone posts Tamsen comments and replies" on public.tamsen_comments;
create policy "Anyone posts Tamsen comments and replies" on public.tamsen_comments
  for insert to anon, authenticated
  with check (
    char_length(btrim(name)) between 1 and 60
    and char_length(btrim(message)) between 1 and 2000
    and (
      parent_id is null
      or exists (
        select 1 from public.tamsen_comments as root_comment
        where root_comment.id = tamsen_comments.parent_id
          and root_comment.parent_id is null
      )
    )
  );

drop policy if exists "Only Tamsen admin deletes comments" on public.tamsen_comments;
create policy "Only Tamsen admin deletes comments" on public.tamsen_comments
  for delete to authenticated
  using (auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid);
