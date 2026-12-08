-- Each account keeps at most 500 saved readings and 100 saved people (#122).
-- Run with `npm run test:db` against a local Supabase (see README).
begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com', 'authenticated', 'authenticated');

-- Everything below runs as user A, the way the app does.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     select ('aaaaaaaa-1111-0000-0000-' || lpad(n::text, 12, '0'))::uuid, now(), '{}'
     from generate_series(1, 500) n $$,
  '500 readings fit'
);
select throws_ok(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     values (gen_random_uuid(), now(), '{}') $$,
  'PH001', null, 'the 501st reading is rejected'
);
select lives_ok(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     values ('aaaaaaaa-1111-0000-0000-000000000001', now(), '{"retried": true}')
     on conflict (id) do update set reading = excluded.reading $$,
  'a retried save of a stored reading still works when full'
);

select lives_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     select 'Person ' || n, '1990-01-01', 'Lima', -12.0, -77.0 from generate_series(1, 100) n $$,
  '100 people fit'
);
select throws_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     values ('One too many', '1990-01-01', 'Lima', -12.0, -77.0) $$,
  'PH001', null, 'the 101st person is rejected'
);

-- Deleting frees a place.
delete from public.phase_saved_readings where id = 'aaaaaaaa-1111-0000-0000-000000000002';
select lives_ok(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     values (gen_random_uuid(), now(), '{}') $$,
  'a new reading fits after deleting one'
);

-- The caps are per account: A being full does not affect B.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     values (gen_random_uuid(), now(), '{}') $$,
  'another account can still save a reading'
);
select lives_ok(
  $$ insert into public.phase_profiles (name, birth_date, birth_place, lat, lon)
     values ('Bo', '1990-01-01', 'Lima', -12.0, -77.0) $$,
  'another account can still save a person'
);

select * from finish();
rollback;
