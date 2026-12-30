-- DevWeb unique usernames (case-insensitive)
-- Run this once in Supabase SQL Editor before deploying the matching app update.
create table if not exists public.devweb_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint devweb_username_format check (username ~ '^[A-Za-z0-9_]{3,24}$')
);
create unique index if not exists devweb_profiles_username_lower_unique
  on public.devweb_profiles (lower(username));
alter table public.devweb_profiles enable row level security;
drop policy if exists "Users can read their own DevWeb profile" on public.devweb_profiles;
create policy "Users can read their own DevWeb profile" on public.devweb_profiles
  for select to authenticated using (auth.uid() = user_id);
revoke all on public.devweb_profiles from anon, authenticated;
grant select on public.devweb_profiles to authenticated;

create or replace function public.set_devweb_username(requested_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_name text := btrim(requested_username);
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'You must be signed in to set a username.';
  end if;
  if clean_name !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Username must be 3–24 characters and use only letters, numbers or underscores.';
  end if;
  insert into public.devweb_profiles(user_id, username, updated_at)
  values (current_user_id, clean_name, now())
  on conflict (user_id) do update
    set username = excluded.username, updated_at = now();
  return clean_name;
exception
  when unique_violation then
    raise exception 'That username is already taken.';
end;
$$;
revoke all on function public.set_devweb_username(text) from public, anon;
grant execute on function public.set_devweb_username(text) to authenticated;

create or replace function public.devweb_create_profile_for_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text := new.raw_user_meta_data ->> 'username';
begin
  if requested_name is not null and requested_name ~ '^[A-Za-z0-9_]{3,24}$' then
    insert into public.devweb_profiles(user_id, username)
    values (new.id, requested_name);
  end if;
  return new;
exception
  when unique_violation then
    raise exception 'That username is already taken.';
end;
$$;
drop trigger if exists devweb_auth_user_profile on auth.users;
create trigger devweb_auth_user_profile
  after insert on auth.users
  for each row execute function public.devweb_create_profile_for_new_auth_user();
