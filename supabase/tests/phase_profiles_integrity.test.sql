-- One "me" and one person per name per account, and the phase_profiles_details_changed
-- trigger that unlinks readings when a person's birth details change.
-- Run with `npm run test:db` against a local Supabase (see README).
begin;

create extension if not exists pgtap with schema extensions;

select plan(20);

-- Fixtures, created as the postgres superuser (bypasses RLS).
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com', 'authenticated', 'authenticated');

insert into public.phase_profiles (id, user_id, name, is_self, birth_date, birth_time, birth_place, lat, lon)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Me', true, '1990-01-01', '08:30', 'Buenos Aires', -34.6, -58.4),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Ana', false, '1985-05-05', null, 'Madrid', 40.4, -3.7),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Me', true, '1970-07-07', null, 'Berlin', 52.5, 13.4),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Bo', false, '1960-06-06', null, 'Oslo', 59.9, 10.7);

-- Two readings for Ana and one for A's "me".
insert into public.phase_saved_readings (id, user_id, profile_id, calculated_for, reading)
values
  ('aaaaaaaa-1111-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', '2026-12-01T12:00:00Z', '{}'),
  ('aaaaaaaa-1111-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', '2026-12-02T12:00:00Z', '{}'),
  ('aaaaaaaa-1111-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-01T12:00:00Z', '{}');

-- Everything below runs as user A, the way the app does.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

-- One "me" per account.
select throws_ok(
  $$ insert into public.phase_profiles (name, is_self, birth_date, birth_place, lat, lon)
     values ('Me again', true, '1991-01-01', 'Lima', -12.0, -77.0) $$,
  '23505', null, 'a second "me" is rejected'
);
select throws_ok(
  $$ update public.phase_profiles set is_self = true where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$,
  '23505', null, 'another person cannot become a second "me"'
);

-- One person per name, ignoring case and surrounding spaces.
select throws_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     values ('Ana', '2000-01-01', 'Lima', -12.0, -77.0) $$,
  '23505', null, 'a duplicate name is rejected'
);
select throws_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     values ('  aNA ', '2000-01-01', 'Lima', -12.0, -77.0) $$,
  '23505', null, 'a duplicate name differing only in case and spaces is rejected'
);
select lives_ok(
  $$ insert into public.phase_profiles (id, name, birth_date, birth_place, lat, lon)
     values ('aaaaaaaa-0000-0000-0000-000000000003', 'Cleo', '2000-01-01', 'Lima', -12.0, -77.0) $$,
  'a person with a new name is accepted'
);
select throws_ok(
  $$ update public.phase_profiles set name = 'ana' where id = 'aaaaaaaa-0000-0000-0000-000000000003' $$,
  '23505', null, 'renaming a person to an existing name is rejected'
);
select lives_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     values ('Bo', '2000-01-01', 'Lima', -12.0, -77.0) $$,
  'a name used in another account is accepted'
);
select throws_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     values ('   ', '2000-01-01', 'Lima', -12.0, -77.0) $$,
  '23514', null, 'a blank name is rejected'
);

-- Renaming, or saving the same details again, keeps the readings linked.
update public.phase_profiles set name = 'Ana María' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select results_eq(
  $$ select id from public.phase_saved_readings where profile_id = 'aaaaaaaa-0000-0000-0000-000000000002' order by id $$,
  $$ values ('aaaaaaaa-1111-0000-0000-000000000001'::uuid), ('aaaaaaaa-1111-0000-0000-000000000002'::uuid) $$,
  'renaming a person keeps their readings linked'
);
update public.phase_profiles
  set birth_date = '1985-05-05', birth_time = null, birth_place = 'Madrid', lat = 40.4, lon = -3.7, updated_at = now()
  where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  2,
  'saving unchanged birth details keeps their readings linked'
);

-- Changing any birth detail unlinks that person's readings, and only theirs.
-- Before each case the readings are linked again.
update public.phase_profiles set birth_date = '1985-05-06' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id is null),
  2,
  'changing the birth date unlinks the person''s readings'
);
select is(
  (select profile_id from public.phase_saved_readings where id = 'aaaaaaaa-1111-0000-0000-000000000003'),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid,
  'readings of other people stay linked'
);
select is(
  (select count(*)::int from public.phase_saved_readings),
  3,
  'unlinking keeps the readings themselves'
);

update public.phase_saved_readings set profile_id = 'aaaaaaaa-0000-0000-0000-000000000002' where profile_id is null;
update public.phase_profiles set birth_time = '12:00' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id is null),
  2,
  'adding a birth time unlinks the person''s readings'
);

update public.phase_saved_readings set profile_id = 'aaaaaaaa-0000-0000-0000-000000000001' where profile_id is null;
update public.phase_profiles set birth_time = null where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id is null),
  3,
  'removing a birth time unlinks the person''s readings'
);

update public.phase_saved_readings set profile_id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set birth_place = 'Buenos Aires, Argentina' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id is null),
  3,
  'changing the birth place unlinks the person''s readings'
);

update public.phase_saved_readings set profile_id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set lat = -34.61 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id is null),
  3,
  'changing the latitude unlinks the person''s readings'
);

update public.phase_saved_readings set profile_id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set lon = -58.38 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.phase_saved_readings where profile_id is null),
  3,
  'changing the longitude unlinks the person''s readings'
);

-- Deleting a person unlinks their readings too, keeping the readings.
update public.phase_saved_readings set profile_id = 'aaaaaaaa-0000-0000-0000-000000000003';
delete from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000003';
select results_eq(
  $$ select count(*)::int, count(profile_id)::int from public.phase_saved_readings $$,
  $$ values (3, 0) $$,
  'deleting a person unlinks their readings and keeps them'
);

-- B's people were untouched by A's edits.
reset role;
select results_eq(
  $$ select name, birth_place from public.phase_profiles
     where user_id = '22222222-2222-2222-2222-222222222222' order by id $$,
  $$ values ('Me', 'Berlin'), ('Bo', 'Oslo') $$,
  'B''s people are unchanged'
);

select * from finish();
rollback;
