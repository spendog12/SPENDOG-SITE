-- Run once in Supabase SQL Editor.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  excerpt text,
  content text,
  published boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text,
  status text default 'Active',
  url text,
  image_url text,
  visible boolean default true,
  created_at timestamptz default now()
);

alter table public.posts enable row level security;
alter table public.projects enable row level security;

grant select on public.posts to anon, authenticated;
grant select, insert, update, delete on public.posts to authenticated;
grant select on public.projects to anon, authenticated;
grant select, insert, update, delete on public.projects to authenticated;

create policy "Public reads published posts" on public.posts
for select to anon, authenticated using (published = true);

create policy "Public reads visible projects" on public.projects
for select to anon, authenticated using (visible = true);

-- Replace YOUR-ADMIN-UUID with the UUID shown for your admin user
-- in Supabase Authentication > Users, then run these policies.
create policy "Admin manages posts" on public.posts
for all to authenticated
using (auth.uid() = 'YOUR-ADMIN-UUID'::uuid)
with check (auth.uid() = 'YOUR-ADMIN-UUID'::uuid);

create policy "Admin manages projects" on public.projects
for all to authenticated
using (auth.uid() = 'YOUR-ADMIN-UUID'::uuid)
with check (auth.uid() = 'YOUR-ADMIN-UUID'::uuid);
