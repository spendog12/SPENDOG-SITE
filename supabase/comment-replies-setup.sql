-- Add one-level replies and admin replies to existing journal/project comments.
-- Replace 88225bbe-dcf0-49b7-8b73-eb1e40c105bb with the admin UUID from Authentication > Users.

alter table public.comments
  add column if not exists parent_id uuid references public.comments(id) on delete cascade,
  add column if not exists is_admin boolean not null default false;

create index if not exists comments_parent_created_idx
  on public.comments (parent_id, created_at);

grant select, insert on public.comments to anon, authenticated;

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

drop policy if exists "Admin can add journal and project comments" on public.comments;
create policy "Admin can add journal and project comments"
  on public.comments for insert to authenticated
  with check (
    auth.uid() = '88225bbe-dcf0-49b7-8b73-eb1e40c105bb'::uuid
    and parent_id is not null
    and is_admin = true
    and target_type in ('post', 'project')
    and char_length(btrim(name)) between 1 and 60
    and char_length(btrim(content)) between 1 and 2000
    and exists (
      select 1 from public.comments as root_comment
      where root_comment.id = comments.parent_id
        and root_comment.parent_id is null
        and root_comment.target_type = comments.target_type
        and root_comment.target_id = comments.target_id
    )
  );
