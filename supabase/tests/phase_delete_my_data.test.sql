-- public.phase_delete_my_data() (Delete my data in My data).
-- Run with `npm run test:db` against a local Supabase (see README).
begin;

create extension if not exists pgtap with schema extensions;

select plan(11);

-- Fixtures, created as the postgres superuser (bypasses RLS).
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com', 'authenticated', 'authenticated');

insert into public.phase_profiles (id, user_id, name, is_self, birth_date, birth_place, lat, lon)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Me', true, '1990-01-01', 'Buenos Aires', -34.6, -58.4),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Ana', false, '1985-05-05', 'Madrid', 40.4, -3.7),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Me', true, '1970-07-07', 'Berlin', 52.5, 13.4),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Bo', false, '1960-06-06', 'Oslo', 59.9, 10.7);

insert into public.phase_saved_readings (id, user_id, profile_id, calculated_for, reading)
values
  ('aaaaaaaa-1111-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-01T12:00:00Z', '{}'),
  ('aaaaaaaa-1111-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', null, '2026-12-02T12:00:00Z', '{}'),
  ('bbbbbbbb-1111-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000002', '2026-12-01T12:00:00Z', '{}');

-- Who may call it, and how it runs.
select ok(
  not has_function_privilege('anon', 'public.phase_delete_my_data()', 'execute'),
  'anon cannot execute phase_delete_my_data()'
);
select ok(
  has_function_privilege('authenticated', 'public.phase_delete_my_data()', 'execute'),
  'authenticated can execute phase_delete_my_data()'
);
select is(
  (select prosecdef from pg_proc where oid = 'public.phase_delete_my_data()'::regprocedure),
  false,
  'phase_delete_my_data() runs as the caller (security invoker), so RLS applies'
);

-- A visitor who isn't signed in is refused, even with a forged user id.
set local role anon;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"anon"}', true);

select throws_ok(
  $$ select public.phase_delete_my_data() $$,
  '42501', null, 'anon cannot call phase_delete_my_data()'
);

-- A signed-in request without a user id deletes nothing.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select public.phase_delete_my_data();

reset role;
select results_eq(
  $$ select (select count(*)::int from public.phase_profiles), (select count(*)::int from public.phase_saved_readings) $$,
  $$ values (4, 3) $$,
  'a call without a user id deletes nothing'
);

-- Signed in as user A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok($$ select public.phase_delete_my_data() $$, 'A can delete their data');
select is_empty(
  $$ select id from public.phase_profiles union all select id from public.phase_saved_readings $$,
  'A has no people or readings left'
);

-- Back to the superuser to check what remains.
reset role;

select is(
  (select count(*)::int from public.phase_profiles where user_id = '11111111-1111-1111-1111-111111111111')
    + (select count(*)::int from public.phase_saved_readings where user_id = '11111111-1111-1111-1111-111111111111'),
  0,
  'all of A''s people and readings are gone'
);
select ok(
  exists (select 1 from auth.users where id = '11111111-1111-1111-1111-111111111111'),
  'A''s account is kept'
);
select results_eq(
  $$ select id from public.phase_profiles order by id $$,
  $$ values ('bbbbbbbb-0000-0000-0000-000000000001'::uuid), ('bbbbbbbb-0000-0000-0000-000000000002'::uuid) $$,
  'B''s people are kept'
);
select results_eq(
  $$ select id, profile_id from public.phase_saved_readings $$,
  $$ values ('bbbbbbbb-1111-0000-0000-000000000001'::uuid, 'bbbbbbbb-0000-0000-0000-000000000002'::uuid) $$,
  'B''s reading is kept, still linked to B''s person'
);

select * from finish();
rollback;
