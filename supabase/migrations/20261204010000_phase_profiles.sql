-- Birth details the account owner chose to save: their own ("is_self") and other people's.
create table public.phase_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  is_self boolean not null default false,
  birth_date date not null check (birth_date >= date '0100-01-01'),
  birth_time time,
  birth_place text not null check (char_length(birth_place) between 1 and 300),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets readings reference a person only within the same account.
  unique (id, user_id)
);

create index phase_profiles_owner_idx on public.phase_profiles (user_id, is_self desc, name);
-- At most one "me" profile per account.
create unique index phase_profiles_one_self_idx on public.phase_profiles (user_id) where is_self;

alter table public.phase_profiles enable row level security;

revoke all on public.phase_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.phase_profiles to authenticated;

create policy "Read own Phase profiles" on public.phase_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own Phase profiles" on public.phase_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit own Phase profiles" on public.phase_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own Phase profiles" on public.phase_profiles
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Readings link to the person they were calculated for, never copying the name.
-- Deleting the person unlinks their readings, so the name is gone everywhere.
alter table public.phase_saved_readings
  add column profile_id uuid,
  add constraint phase_saved_readings_profile_fkey foreign key (profile_id, user_id)
    references public.phase_profiles (id, user_id) on delete set null (profile_id);

create index phase_saved_readings_profile_idx on public.phase_saved_readings (profile_id);

-- Removes every saved person and reading for the caller in one transaction.
-- security invoker: row-level security still applies, so it can only touch the caller's rows.
create function public.phase_delete_my_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.phase_saved_readings where user_id = (select auth.uid());
  delete from public.phase_profiles where user_id = (select auth.uid());
$$;

revoke execute on function public.phase_delete_my_data() from public, anon;
grant execute on function public.phase_delete_my_data() to authenticated;
