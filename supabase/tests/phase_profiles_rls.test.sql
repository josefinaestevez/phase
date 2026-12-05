-- Row-level security for public.phase_profiles (saved people).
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
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Ana', false, '1985-05-05', 'Madrid', 40.4, -3.7),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Me', true, '1970-07-07', 'Berlin', 52.5, 13.4),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Bo', false, '1960-06-06', 'Oslo', 59.9, 10.7);

-- Schema guards: RLS stays on, only signed-in users get access, and every policy is for them.
select ok(
  (select relrowsecurity from pg_class where oid = 'public.phase_profiles'::regclass),
  'row level security is enabled on phase_profiles'
);
select ok(
  not has_table_privilege('anon', 'public.phase_profiles', 'select, insert, update, delete, truncate'),
  'anon has no privileges on phase_profiles'
);
select ok(
  not has_table_privilege('authenticated', 'public.phase_profiles', 'truncate'),
  'authenticated cannot truncate phase_profiles'
);
select is_empty(
  $$ select policyname from pg_policies
     where schemaname = 'public' and tablename = 'phase_profiles'
       and (roles <> '{authenticated}' or permissive <> 'PERMISSIVE') $$,
  'every phase_profiles policy applies only to authenticated'
);
-- Each command has exactly one policy, limited to the caller's own rows. Update this
-- when a policy changes on purpose: the RLS tests below can't catch a loose delete or
-- update policy, because the select policy already hides other accounts' rows.
select results_eq(
  $$ select cmd collate "default", coalesce(qual, '') collate "default", coalesce(with_check, '') collate "default"
     from pg_policies
     where schemaname = 'public' and tablename = 'phase_profiles' order by cmd $$,
  $$ values
       ('DELETE', '(( SELECT auth.uid() AS uid) = user_id)', ''),
       ('INSERT', '', '(( SELECT auth.uid() AS uid) = user_id)'),
       ('SELECT', '(( SELECT auth.uid() AS uid) = user_id)', ''),
       ('UPDATE', '(( SELECT auth.uid() AS uid) = user_id)', '(( SELECT auth.uid() AS uid) = user_id)') $$,
  'phase_profiles policies are limited to the caller''s own rows'
);

-- A visitor who isn't signed in: the anon role is refused outright, even with a forged user id.
set local role anon;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"anon"}', true);

select throws_ok(
  $$ select id from public.phase_profiles $$,
  '42501', null, 'anon cannot read people'
);
select throws_ok(
  $$ insert into public.phase_profiles (user_id, name, birth_date, birth_place, lat, lon)
     values ('11111111-1111-1111-1111-111111111111', 'X', '2000-01-01', 'Lima', 0, 0) $$,
  '42501', null, 'anon cannot add people'
);
select throws_ok(
  $$ update public.phase_profiles set name = 'X' $$,
  '42501', null, 'anon cannot edit people'
);
select throws_ok(
  $$ delete from public.phase_profiles $$,
  '42501', null, 'anon cannot delete people'
);

-- A signed-in request without a user id sees nothing.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);

select is_empty($$ select id from public.phase_profiles $$, 'a request without a user id gets no people');

-- Signed in as user A.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select results_eq(
  $$ select id from public.phase_profiles order by id $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid), ('aaaaaaaa-0000-0000-0000-000000000002'::uuid) $$,
  'A sees only their own people'
);
select is_empty(
  $$ select id from public.phase_profiles where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'A cannot read B''s people even when filtering by B''s user_id'
);
select lives_ok(
  $$ insert into public.phase_profiles (id, name, birth_date, birth_place, lat, lon)
     values ('aaaaaaaa-0000-0000-0000-000000000003', 'Cleo', '2001-02-03', 'Lima', -12.0, -77.0) $$,
  'A can add a person, owned by A by default'
);
select throws_ok(
  $$ insert into public.phase_profiles (user_id, name, birth_date, birth_place, lat, lon)
     values ('22222222-2222-2222-2222-222222222222', 'Planted', '2000-01-01', 'Lima', 0, 0) $$,
  '42501', null, 'A cannot add a person to B''s account'
);
select is_empty(
  $$ update public.phase_profiles set name = 'Changed'
     where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning id $$,
  'A cannot edit B''s person'
);
select is_empty(
  $$ update public.phase_profiles set user_id = '11111111-1111-1111-1111-111111111111'
     where user_id = '22222222-2222-2222-2222-222222222222' returning id $$,
  'A cannot take over B''s people'
);
select throws_ok(
  $$ update public.phase_profiles set user_id = '22222222-2222-2222-2222-222222222222'
     where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$,
  '42501', null, 'A cannot move their own person into B''s account'
);
select is_empty(
  $$ delete from public.phase_profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning id $$,
  'A cannot delete B''s person'
);
-- isnt_empty rather than results_eq: results_eq opens a cursor, which DML can't use.
select isnt_empty(
  $$ update public.phase_profiles set name = 'Cleopatra'
     where id = 'aaaaaaaa-0000-0000-0000-000000000003' returning id $$,
  'A can rename their own person'
);
select results_eq(
  $$ delete from public.phase_profiles where not is_self returning id $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000002'::uuid), ('aaaaaaaa-0000-0000-0000-000000000003'::uuid) $$,
  'an unfiltered delete by A removes only A''s people'
);

-- Back to the superuser to check nothing of B's changed behind RLS.
reset role;

select results_eq(
  $$ select id, user_id, name from public.phase_profiles
     where user_id = '22222222-2222-2222-2222-222222222222' order by id $$,
  $$ values
       ('bbbbbbbb-0000-0000-0000-000000000001'::uuid, '22222222-2222-2222-2222-222222222222'::uuid, 'Me'),
       ('bbbbbbbb-0000-0000-0000-000000000002'::uuid, '22222222-2222-2222-2222-222222222222'::uuid, 'Bo') $$,
  'B''s people are unchanged'
);
select is(
  (select count(*)::int from public.phase_profiles where name = 'Planted'),
  0,
  'no person was planted in B''s account'
);
select results_eq(
  $$ select id from public.phase_profiles where user_id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid) $$,
  'A keeps only their "me" after the delete'
);

select * from finish();
rollback;
