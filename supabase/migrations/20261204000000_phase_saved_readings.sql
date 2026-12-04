create table public.phase_saved_readings (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  calculated_for timestamptz not null,
  reading jsonb not null check (
    jsonb_typeof(reading) = 'object' and pg_column_size(reading) <= 131072
  )
);

create index phase_saved_readings_owner_date_idx
  on public.phase_saved_readings (user_id, calculated_for desc, id desc);

alter table public.phase_saved_readings enable row level security;

revoke all on public.phase_saved_readings from public, anon, authenticated;
grant select, delete on public.phase_saved_readings to authenticated;
grant insert, update on public.phase_saved_readings to authenticated;

create policy "Read own Phase readings" on public.phase_saved_readings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Save own Phase readings" on public.phase_saved_readings
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- A retried save replaces the snapshot it may already have stored.
create policy "Replace own Phase readings" on public.phase_saved_readings
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own Phase readings" on public.phase_saved_readings
  for delete to authenticated using ((select auth.uid()) = user_id);
