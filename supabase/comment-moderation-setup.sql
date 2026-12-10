-- Comment moderation for journal posts and projects.
-- Run after supabase-comments-setup.sql in the Supabase SQL Editor.
-- Replace YOUR-ADMIN-USER-UUID below with the UUID from Authentication > Users.

create table if not exists public.comment_moderation_settings (
  id boolean primary key default true check (id),
  banned_words text[] not null default '{}'::text[],
  updated_at timestamptz not null default now()
);

insert into public.comment_moderation_settings (id, banned_words)
values (true, '{}'::text[])
on conflict (id) do nothing;

alter table public.comment_moderation_settings enable row level security;
grant select, insert, update on public.comment_moderation_settings to authenticated;
revoke all on public.comment_moderation_settings from anon;

drop policy if exists "Admin reads comment moderation settings" on public.comment_moderation_settings;
create policy "Admin reads comment moderation settings"
  on public.comment_moderation_settings for select to authenticated
  using (auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid);

drop policy if exists "Admin manages comment moderation settings" on public.comment_moderation_settings;
create policy "Admin manages comment moderation settings"
  on public.comment_moderation_settings for all to authenticated
  using (auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid)
  with check (auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid);

-- Add thread and admin-label fields for existing installations.
alter table public.comments
  add column if not exists parent_id uuid references public.comments(id) on delete cascade,
  add column if not exists is_admin boolean not null default false;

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

create index if not exists comments_parent_created_idx
  on public.comments (parent_id, created_at);

-- Keep deletions admin-only at the database boundary; the UI is not a security control.
grant delete on public.comments to authenticated;
drop policy if exists "Only admin deletes journal and project comments" on public.comments;
create policy "Only admin deletes journal and project comments"
  on public.comments for delete to authenticated
  using (auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid);

drop policy if exists "Admin can add journal and project comments" on public.comments;
create policy "Admin can add journal and project comments"
  on public.comments for insert to authenticated
  with check (
    auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid
    and parent_id is not null
    and is_admin = true
    and target_type in ('post', 'project')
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

create or replace function public.reject_comments_with_banned_words()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  banned_word text;
  submitted_text text;
begin
  submitted_text := lower(coalesce(new.name, '') || ' ' || coalesce(new.content, ''));
  select word into banned_word
  from public.comment_moderation_settings as settings,
       unnest(settings.banned_words) as word
  where settings.id = true
    and length(btrim(word)) > 0
    and position(lower(btrim(word)) in submitted_text) > 0
  limit 1;

  if banned_word is not null then
    raise exception 'Your comment contains a word that is not allowed.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_comments_with_banned_words() from public, anon, authenticated;
drop trigger if exists comments_reject_banned_words on public.comments;
create trigger comments_reject_banned_words
  before insert or update of name, content on public.comments
  for each row execute function public.reject_comments_with_banned_words();
