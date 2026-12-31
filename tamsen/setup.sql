-- An Incomplete History — public, no-login content and media storage.
-- Run this once in the existing Supabase project's SQL Editor.
-- Anyone who can reach /tamsen/edit/ can change the archive. There is intentionally
-- no authentication or access-control boundary for this table or media bucket.

create table if not exists public.tamsen_archive_content (
  id integer primary key check (id = 1),
  content jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.tamsen_archive_content enable row level security;
grant select, insert, update on public.tamsen_archive_content to anon, authenticated;

drop policy if exists "Public reads Tamsen archive" on public.tamsen_archive_content;
create policy "Public reads Tamsen archive"
  on public.tamsen_archive_content for select to anon, authenticated
  using (id = 1);

drop policy if exists "Anyone edits Tamsen archive" on public.tamsen_archive_content;
create policy "Anyone edits Tamsen archive"
  on public.tamsen_archive_content for all to anon, authenticated
  using (id = 1)
  with check (id = 1);

insert into storage.buckets (id, name, public)
values ('tamsen-archive-media', 'tamsen-archive-media', true)
on conflict (id) do update set public = true;

grant select, insert, update, delete on storage.objects to anon, authenticated;

drop policy if exists "Public reads Tamsen archive media" on storage.objects;
create policy "Public reads Tamsen archive media"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'tamsen-archive-media');

drop policy if exists "Anyone uploads Tamsen archive media" on storage.objects;
create policy "Anyone uploads Tamsen archive media"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'tamsen-archive-media');

drop policy if exists "Anyone updates Tamsen archive media" on storage.objects;
create policy "Anyone updates Tamsen archive media"
  on storage.objects for update to anon, authenticated
  using (bucket_id = 'tamsen-archive-media')
  with check (bucket_id = 'tamsen-archive-media');

drop policy if exists "Anyone deletes Tamsen archive media" on storage.objects;
create policy "Anyone deletes Tamsen archive media"
  on storage.objects for delete to anon, authenticated
  using (bucket_id = 'tamsen-archive-media');
