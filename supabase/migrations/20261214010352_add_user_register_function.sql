-- Migration: Add Supabase user registration trigger & authenticated RPC function
-- 1) private.handle_new_auth_user(): non-exposed schema trigger auto-provisioning public.users on auth.users signup
-- 2) public.register_user_profile(): SECURITY INVOKER RPC callable only by authenticated users (respects RLS, enforces role='explorer')

create schema if not exists private;
revoke all on schema private from public;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_display_name text;
  v_base_username text;
  v_username text;
  v_suffix text;
begin
  v_email := lower(coalesce(new.email, ''));
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), '');
  if v_display_name is null then
    v_display_name := split_part(v_email, '@', 1);
  end if;
  if v_display_name = '' then
    v_display_name := 'Explorer';
  end if;

  v_base_username := regexp_replace(
    lower(coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(v_email, '@', 1), 'user')),
    '[^a-z0-9_-]+',
    '_',
    'g'
  );
  v_base_username := trim(both '_' from left(v_base_username, 24));
  if v_base_username = '' then
    v_base_username := 'user';
  end if;

  v_username := v_base_username;
  if exists (select 1 from public.users where username = v_username and auth_uid is distinct from new.id) then
    v_suffix := substr(replace(new.id::text, '-', ''), 1, 6);
    v_username := left(v_base_username, 20) || '_' || v_suffix;
  end if;

  insert into public.users (
    id,
    auth_uid,
    email,
    username,
    display_name,
    role,
    bio,
    preferred_mode,
    favorite_domain_ids,
    saved_content_ids,
    liked_content_ids,
    filter_settings,
    taste_vector
  )
  values (
    new.id::text,
    new.id,
    nullif(v_email, ''),
    v_username,
    v_display_name,
    'explorer',
    '',
    'simple',
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '{"domainId":"all","type":"all","savedOnly":false,"minQuality":0,"sortBy":"recommended","search":""}'::jsonb,
    '{"domains":{},"types":{}}'::jsonb
  )
  on conflict (auth_uid) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_auth_user();

-- Callable RPC for authenticated users to finalize/update their registration profile
-- Uses SECURITY INVOKER so Postgres RLS ((select auth.uid()) = auth_uid) is strictly enforced.
-- Never allows changing role; new registrations always receive 'explorer'.
create or replace function public.register_user_profile(
  p_display_name text,
  p_username text,
  p_bio text default ''
)
returns public.users
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid;
  v_email text;
  v_display_name text;
  v_username text;
  v_suffix text;
  v_row public.users;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_email := lower(coalesce(auth.jwt()->>'email', ''));
  v_display_name := trim(coalesce(p_display_name, ''));
  if v_display_name = '' then
    raise exception 'Display name is required';
  end if;

  v_username := regexp_replace(lower(trim(coalesce(p_username, ''))), '[^a-z0-9_-]+', '_', 'g');
  v_username := trim(both '_' from left(v_username, 28));
  if v_username = '' then
    v_username := 'user_' || substr(replace(v_uid::text, '-', ''), 1, 6);
  end if;

  if exists (select 1 from public.users where username = v_username and auth_uid is distinct from v_uid) then
    v_suffix := substr(replace(v_uid::text, '-', ''), 1, 6);
    v_username := left(v_username, 20) || '_' || v_suffix;
  end if;

  insert into public.users (
    id,
    auth_uid,
    email,
    username,
    display_name,
    role,
    bio,
    preferred_mode,
    filter_settings,
    taste_vector
  )
  values (
    v_uid::text,
    v_uid,
    nullif(v_email, ''),
    v_username,
    v_display_name,
    'explorer',
    trim(coalesce(p_bio, '')),
    'simple',
    '{"domainId":"all","type":"all","savedOnly":false,"minQuality":0,"sortBy":"recommended","search":""}'::jsonb,
    '{"domains":{},"types":{}}'::jsonb
  )
  on conflict (auth_uid) do update set
    display_name = excluded.display_name,
    username = excluded.username,
    bio = excluded.bio,
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.register_user_profile(text, text, text) from public;
grant execute on function public.register_user_profile(text, text, text) to authenticated;
