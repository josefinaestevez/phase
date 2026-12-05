-- Row-level security for public.phase_saved_readings (My journal).
-- Run with `npm run test:db` against a local Supabase (see README).
begin;

create extension if not exists pgtap with schema extensions;

select plan(23);

-- Fixtures, created as the postgres superuser (bypasses RLS).
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com', 'authenticated', 'authenticated');

insert into public.phase_profiles (id, user_id, name, is_self, birth_date, birth_place, lat, lon)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Me', true, '1990-01-01', 'Buenos Aires', -34.6, -58.4),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Me', true, '1970-07-07', 'Berlin', 52.5, 13.4);

insert into public.phase_saved_readings (id, user_id, profile_id, calculated_for, reading)
values
  ('aaaaaaaa-1111-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-01T12:00:00Z', '{"by":"A"}'),
  ('bbbbbbbb-1111-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-12-01T12:00:00Z', '{"by":"B"}');

-- Schema guards: RLS stays on, only signed-in users get access, and every policy is for them.
select ok(
  (select relrowsecurity from pg_class where oid = 'public.phase_saved_readings'::regclass),
  'row level security is enabled on phase_saved_readings'
);
select ok(
  not has_table_privilege('anon', 'public.phase_saved_readings', 'select, insert, update, delete, truncate'),
  'anon has no privileges on phase_saved_readings'
);
select ok(
  not has_table_privilege('authenticated', 'public.phase_saved_readings', 'truncate'),
  'authenticated cannot truncate phase_saved_readings'
);
select is_empty(
  $$ select policyname from pg_policies
     where schemaname = 'public' and tablename = 'phase_saved_readings'
       and (roles <> '{authenticated}' or permissive <> 'PERMISSIVE') $$,
  'every phase_saved_readings policy applies only to authenticated'
);
-- Each command has exactly one policy, limited to the caller's own rows. Update this
-- when a policy changes on purpose: the RLS tests below can't catch a loose delete or
-- update policy, because the select policy already hides other accounts' rows.
select results_eq(
  $$ select cmd collate "default", coalesce(qual, '') collate "default", coalesce(with_check, '') collate "default"
     from pg_policies
     where schemaname = 'public' and tablename = 'phase_saved_readings' order by cmd $$,
  $$ values
       ('DELETE', '(( SELECT auth.uid() AS uid) = user_id)', ''),
       ('INSERT', '', '(( SELECT auth.uid() AS uid) = user_id)'),
       ('SELECT', '(( SELECT auth.uid() AS uid) = user_id)', ''),
       ('UPDATE', '(( SELECT auth.uid() AS uid) = user_id)', '(( SELECT auth.uid() AS uid) = user_id)') $$,
  'phase_saved_readings policies are limited to the caller''s own rows'
);

-- A visitor who isn't signed in: the anon role is refused outright, even with a forged user id.
set local role anon;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"anon"}', true);

select throws_ok(
  $$ select id from public.phase_saved_readings $$,
  '42501', null, 'anon cannot read readings'
);
select throws_ok(
  $$ insert into public.phase_saved_readings (id, user_id, calculated_for, reading)
     values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', now(), '{}') $$,
  '42501', null, 'anon cannot save readings'
);
select throws_ok(
  $$ update public.phase_saved_readings set reading = '{}' $$,
  '42501', null, 'anon cannot replace readings'
);
select throws_ok(
  $$ delete from public.phase_saved_readings $$,
  '42501', null, 'anon cannot delete readings'
);

-- A signed-in request without a user id sees nothing.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);

select is_empty($$ select id from public.phase_saved_readings $$, 'a request without a user id gets no readings');

-- Signed in as user A.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select results_eq(
  $$ select id from public.phase_saved_readings $$,
  $$ values ('aaaaaaaa-1111-0000-0000-000000000001'::uuid) $$,
  'A sees only their own readings'
);
select is_empty(
  $$ select id from public.phase_saved_readings where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'A cannot read B''s readings even when filtering by B''s user_id'
);
select lives_ok(
  $$ insert into public.phase_saved_readings (id, profile_id, calculated_for, reading)
     values ('aaaaaaaa-1111-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', now(), '{"by":"A"}') $$,
  'A can save a reading linked to their own person, owned by A by default'
);
select throws_ok(
  $$ insert into public.phase_saved_readings (id, user_id, calculated_for, reading)
     values (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', now(), '{"by":"A"}') $$,
  '42501', null, 'A cannot save a reading into B''s account'
);
select throws_ok(
  $$ insert into public.phase_saved_readings (id, profile_id, calculated_for, reading)
     values (gen_random_uuid(), 'bbbbbbbb-0000-0000-0000-000000000001', now(), '{"by":"A"}') $$,
  '23503', null, 'A cannot link a reading to B''s person'
);
select throws_ok(
  $$ update public.phase_saved_readings set profile_id = 'bbbbbbbb-0000-0000-0000-000000000001'
     where id = 'aaaaaaaa-1111-0000-0000-000000000001' $$,
  '23503', null, 'A cannot relink their reading to B''s person'
);
-- The app saves with upsert on id; reusing B's id must not overwrite B's reading.
select throws_ok(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     values ('bbbbbbbb-1111-0000-0000-000000000001', now(), '{"by":"A"}')
     on conflict (id) do update set reading = excluded.reading $$,
  '42501', null, 'A cannot overwrite B''s reading with an upsert on its id'
);
select is_empty(
  $$ update public.phase_saved_readings set reading = '{"by":"A"}'
     where id = 'bbbbbbbb-1111-0000-0000-000000000001' returning id $$,
  'A cannot replace B''s reading'
);
select throws_ok(
  $$ update public.phase_saved_readings set user_id = '22222222-2222-2222-2222-222222222222', profile_id = null
     where id = 'aaaaaaaa-1111-0000-0000-000000000002' $$,
  '42501', null, 'A cannot move their own reading into B''s account'
);
select is_empty(
  $$ delete from public.phase_saved_readings where id = 'bbbbbbbb-1111-0000-0000-000000000001' returning id $$,
  'A cannot delete B''s reading'
);
select isnt_empty(
  $$ insert into public.phase_saved_readings (id, calculated_for, reading)
     values ('aaaaaaaa-1111-0000-0000-000000000002', now(), '{"by":"A","retried":true}')
     on conflict (id) do update set reading = excluded.reading returning id $$,
  'A can replace their own reading with an upsert'
);
select results_eq(
  $$ delete from public.phase_saved_readings returning id $$,
  $$ values ('aaaaaaaa-1111-0000-0000-000000000001'::uuid), ('aaaaaaaa-1111-0000-0000-000000000002'::uuid) $$,
  'an unfiltered delete by A removes only A''s readings'
);

-- Back to the superuser to check nothing of B's changed behind RLS.
reset role;

select results_eq(
  $$ select id, user_id, profile_id, reading from public.phase_saved_readings $$,
  $$ values ('bbbbbbbb-1111-0000-0000-000000000001'::uuid, '22222222-2222-2222-2222-222222222222'::uuid,
             'bbbbbbbb-0000-0000-0000-000000000001'::uuid, '{"by":"B"}'::jsonb) $$,
  'B''s reading is unchanged and is the only one left'
);
select * from finish();
rollback;
