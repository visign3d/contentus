-- Migration: Initialize contentus.samaversum tables inside contentus_app
-- Models: domains, users (suggestions + saved filter settings), contents (8 content types)

create table if not exists public.domains (
  id text primary key,
  name text not null,
  tagline text not null default '',
  audience text not null default '',
  voice text not null default '',
  pillars jsonb not null default '[]'::jsonb,
  platforms jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  constraints jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.users (
  id text primary key,
  username text not null unique,
  display_name text not null,
  role text not null default 'creator' check (role in ('creator', 'curator', 'explorer')),
  bio text not null default '',
  preferred_mode text not null default 'simple' check (preferred_mode in ('simple', 'advanced')),
  favorite_domain_ids jsonb not null default '[]'::jsonb,
  saved_content_ids jsonb not null default '[]'::jsonb,
  liked_content_ids jsonb not null default '[]'::jsonb,
  filter_settings jsonb not null default '{}'::jsonb,
  taste_vector jsonb not null default '{"domains":{},"types":{}}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contents (
  id text primary key,
  type text not null check (type in (
    'text',
    'image_url',
    'youtube_video_url',
    'twitter_link',
    'news',
    'travel_destination',
    'audio_url',
    'infographic'
  )),
  domain_id text references public.domains(id) on delete set null,
  user_id text references public.users(id) on delete set null,
  title text not null,
  summary text not null default '',
  source_url text not null default '',
  payload jsonb not null default '{}'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  status text not null default 'published',
  origin text not null default 'manual',
  suggestion_id text,
  creation_id text,
  quality_score numeric not null default 82,
  metrics jsonb not null default '{"views":0,"likes":0,"saves":0,"shares":0,"rating":null}'::jsonb,
  evolution_meta jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for foreign keys and primary filter/sort access paths
create index if not exists idx_contents_domain_id on public.contents (domain_id);
create index if not exists idx_contents_user_id on public.contents (user_id);
create index if not exists idx_contents_type_created_at on public.contents (type, created_at desc);
create index if not exists idx_contents_created_at on public.contents (created_at desc);

-- Explicit Data API role grants (required when tables are not auto-exposed)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.domains to anon, authenticated;
grant select, insert, update, delete on table public.users to anon, authenticated;
grant select, insert, update, delete on table public.contents to anon, authenticated;

-- Enable Row Level Security on all public tables
alter table public.domains enable row level security;
alter table public.users enable row level security;
alter table public.contents enable row level security;

-- Starter policies scoped explicitly to anon & authenticated roles (tighten with Auth for multi-tenant prod)
drop policy if exists "domains_select" on public.domains;
create policy "domains_select" on public.domains for select to anon, authenticated using (true);
drop policy if exists "domains_insert" on public.domains;
create policy "domains_insert" on public.domains for insert to anon, authenticated with check (true);
drop policy if exists "domains_update" on public.domains;
create policy "domains_update" on public.domains for update to anon, authenticated using (true) with check (true);
drop policy if exists "domains_delete" on public.domains;
create policy "domains_delete" on public.domains for delete to anon, authenticated using (true);

drop policy if exists "users_select" on public.users;
create policy "users_select" on public.users for select to anon, authenticated using (true);
drop policy if exists "users_insert" on public.users;
create policy "users_insert" on public.users for insert to anon, authenticated with check (true);
drop policy if exists "users_update" on public.users;
create policy "users_update" on public.users for update to anon, authenticated using (true) with check (true);
drop policy if exists "users_delete" on public.users;
create policy "users_delete" on public.users for delete to anon, authenticated using (true);

drop policy if exists "contents_select" on public.contents;
create policy "contents_select" on public.contents for select to anon, authenticated using (true);
drop policy if exists "contents_insert" on public.contents;
create policy "contents_insert" on public.contents for insert to anon, authenticated with check (true);
drop policy if exists "contents_update" on public.contents;
create policy "contents_update" on public.contents for update to anon, authenticated using (true) with check (true);
drop policy if exists "contents_delete" on public.contents;
create policy "contents_delete" on public.contents for delete to anon, authenticated using (true);
