-- Migration: Real user registration backed by Supabase Auth (auth.users)
-- Links public.users rows to auth.users via auth_uid with ownership-scoped RLS policies.

alter table public.users
  add column if not exists email text unique,
  add column if not exists auth_uid uuid unique references auth.users(id) on delete cascade;

create index if not exists idx_users_auth_uid on public.users (auth_uid);
create index if not exists idx_users_email_lower on public.users (lower(email));

-- Ownership-scoped RLS policies for registered users (never uses deprecated auth.role())
drop policy if exists "users_select" on public.users;
create policy "users_select" on public.users
  for select
  to anon, authenticated
  using (true);

drop policy if exists "users_insert" on public.users;
create policy "users_insert_authenticated" on public.users
  for insert
  to authenticated
  with check ((select auth.uid()) = auth_uid);

create policy "users_insert_seed_anon" on public.users
  for insert
  to anon
  with check (auth_uid is null);

drop policy if exists "users_update" on public.users;
create policy "users_update_authenticated" on public.users
  for update
  to authenticated
  using ((select auth.uid()) = auth_uid)
  with check ((select auth.uid()) = auth_uid);

create policy "users_update_seed_anon" on public.users
  for update
  to anon
  using (auth_uid is null)
  with check (auth_uid is null);

drop policy if exists "users_delete" on public.users;
create policy "users_delete_authenticated" on public.users
  for delete
  to authenticated
  using ((select auth.uid()) = auth_uid);
