-- AI-assisted comment moderation for journal and project comments.
-- Run after comment-moderation-setup.sql and replace the admin UUID below.

alter table public.comment_moderation_settings
  add column if not exists ai_moderation_enabled boolean not null default true,
  add column if not exists moderation_guidelines text not null default
    'Reject sexual content and sexual innuendo, including suggestive double meanings even when phrased with otherwise family-friendly words. Reject hate or slurs, targeted harassment, threats, spam, and attempts to evade the banned-word filter. Allow ordinary disagreement, harmless jokes, and non-suggestive discussion. If intent is ambiguous, send the comment for admin review rather than approving it.';

update public.comment_moderation_settings
set moderation_guidelines = 'Reject sexual content and sexual innuendo, including suggestive double meanings even when phrased with otherwise family-friendly words. Reject hate or slurs, targeted harassment, threats, spam, and attempts to evade the banned-word filter. Allow ordinary disagreement, harmless jokes, and non-suggestive discussion. If intent is ambiguous, send the comment for admin review rather than approving it.'
where length(btrim(moderation_guidelines)) = 0;
alter table public.comment_moderation_settings
  drop constraint if exists comment_moderation_guidelines_length_check;
alter table public.comment_moderation_settings
  add constraint comment_moderation_guidelines_length_check
  check (length(btrim(moderation_guidelines)) between 1 and 4000);

alter table public.comments
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists moderation_reason text;

alter table public.comments
  drop constraint if exists comments_moderation_status_check;
alter table public.comments
  add constraint comments_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'rejected'));

-- A rejected match is retained in the private admin queue; other inserts still
-- pass through the existing banned-word trigger.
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
  if new.moderation_status = 'rejected' then
    return new;
  end if;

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

create index if not exists comments_status_created_idx
  on public.comments (moderation_status, created_at desc);

create table if not exists public.comment_moderation_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);
create index if not exists comment_moderation_rate_limits_window_idx
  on public.comment_moderation_rate_limits (window_started_at);
alter table public.comment_moderation_rate_limits enable row level security;
revoke all on public.comment_moderation_rate_limits from public, anon, authenticated;
grant all on public.comment_moderation_rate_limits to service_role;

create or replace function public.consume_comment_moderation_rate_limit(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_count integer;
begin
  if p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  delete from public.comment_moderation_rate_limits
  where window_started_at < now() - interval '2 days';

  insert into public.comment_moderation_rate_limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set window_started_at = case
        when public.comment_moderation_rate_limits.window_started_at < now() - interval '1 hour' then now()
        else public.comment_moderation_rate_limits.window_started_at
      end,
      request_count = case
        when public.comment_moderation_rate_limits.window_started_at < now() - interval '1 hour' then 1
        else public.comment_moderation_rate_limits.request_count + 1
      end
  returning request_count into current_count;

  return current_count <= 12;
end;
$$;
revoke all on function public.consume_comment_moderation_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_comment_moderation_rate_limit(text) to service_role;

-- Guest comments must use the Edge Function; direct table inserts are disabled.
drop policy if exists "Guests can add comments" on public.comments;
revoke insert, update on public.comments from anon;
grant insert, update on public.comments to authenticated;

-- The Edge Function uses the server-only service role, which needs SQL grants
-- in addition to its RLS bypass to read settings and insert moderated comments.
grant select on public.comment_moderation_settings to service_role;
grant select, insert on public.comments to service_role;

-- Only approved comments are visible publicly. The configured admin can see the full queue.
drop policy if exists "Anyone can read comments" on public.comments;
drop policy if exists "Public can read approved comments" on public.comments;
create policy "Public can read approved comments" on public.comments
  for select to anon, authenticated
  using (moderation_status = 'approved');

drop policy if exists "Admin reads all comments" on public.comments;
create policy "Admin reads all comments" on public.comments
  for select to authenticated
  using (auth.uid() = '88225bbe-dcf0-49b7-8b73-eb1e40c105bb'::uuid);

-- A restrictive policy ensures no older permissive SELECT policy can expose
-- unapproved comments to visitors. Admins can still review the full queue.
alter table public.comments enable row level security;
drop policy if exists "Approved comments only" on public.comments;
create policy "Approved comments only" on public.comments
  as restrictive for select to anon, authenticated
  using (
    moderation_status = 'approved'
    or auth.uid() = '88225bbe-dcf0-49b7-8b73-eb1e40c105bb'::uuid
  );

drop policy if exists "Admin moderates comments" on public.comments;
create policy "Admin moderates comments" on public.comments
  for update to authenticated
  using (auth.uid() = '88225bbe-dcf0-49b7-8b73-eb1e40c105bb'::uuid)
  with check (auth.uid() = '88225bbe-dcf0-49b7-8b73-eb1e40c105bb'::uuid);
