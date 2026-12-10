-- phase_profiles.chart_summary: only a small JSON object, only on the owner's people, and cleared
-- by the phase_profiles_clear_chart_summary trigger when their birth details change.
-- Run with `npm run test:db` against a local Supabase (see README).
begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

-- Fixtures, created as the postgres superuser (bypasses RLS).
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com', 'authenticated', 'authenticated');

insert into public.phase_profiles (id, user_id, name, is_self, birth_date, birth_time, birth_place, lat, lon, chart_summary)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Me', true, '1990-01-01', '08:30', 'Buenos Aires', -34.6, -58.4, null),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Me', true, '1970-07-07', null, 'Berlin', 52.5, 13.4, '{"of":"B"}');

-- Everything below runs as user A, the way the app does.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select isnt_empty(
  $$ update public.phase_profiles set chart_summary = '{"of":"A"}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning id $$,
  'A can save a summary on their own person'
);
select is_empty(
  $$ update public.phase_profiles set chart_summary = '{"of":"A"}'
     where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'A cannot write a summary on B''s person'
);
select throws_ok(
  $$ update public.phase_profiles set chart_summary = '"text"' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'a summary that is not a JSON object is rejected'
);
select throws_ok(
  $$ update public.phase_profiles
     set chart_summary = jsonb_build_object('text', (select string_agg(gen_random_uuid()::text, '') from generate_series(1, 1000)))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'an oversized summary is rejected'
);

-- Renaming, or saving the same details again, keeps it.
update public.phase_profiles set name = 'Myself' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles
  set birth_date = '1990-01-01', birth_time = '08:30', birth_place = 'Buenos Aires', lat = -34.6, lon = -58.4,
      updated_at = now()
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '{"of":"A"}'::jsonb,
  'renaming or saving unchanged details keeps the summary'
);

-- Changing any birth detail clears it. Before each case it is saved again.
update public.phase_profiles set birth_date = '1990-01-02' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'changing the birth date clears the summary'
);

update public.phase_profiles set chart_summary = '{"of":"A"}' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set birth_time = null where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'removing the birth time clears the summary'
);

update public.phase_profiles set chart_summary = '{"of":"A"}' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set birth_place = 'Buenos Aires, Argentina' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'changing the birth place clears the summary'
);

update public.phase_profiles set chart_summary = '{"of":"A"}' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set lat = -34.61 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'changing the latitude clears the summary'
);

update public.phase_profiles set chart_summary = '{"of":"A"}' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.phase_profiles set lon = -58.38 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'changing the longitude clears the summary'
);

-- A summary sent along with new details is for the old chart or unchecked: it goes too.
update public.phase_profiles set birth_date = '1991-01-01', chart_summary = '{"of":"old"}'
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select chart_summary from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'a summary written together with new details is dropped'
);

-- B's summary was untouched by A.
reset role;
select is(
  (select chart_summary from public.phase_profiles where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '{"of":"B"}'::jsonb,
  'B''s summary is unchanged'
);

select * from finish();
rollback;
