-- phase_profiles.solar_return_place: only a small JSON object, and only on the owner's people. It
-- doesn't depend on the birth details, so changing them keeps it.
-- Run with `npm run test:db` against a local Supabase (see README).
begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

-- Fixtures, created as the postgres superuser (bypasses RLS).
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com', 'authenticated', 'authenticated');

insert into public.phase_profiles (id, user_id, name, is_self, birth_date, birth_time, birth_place, lat, lon, solar_return_place)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Me', true, '1990-01-01', '08:30', 'Buenos Aires', -34.6, -58.4, null),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Me', true, '1970-07-07', null, 'Berlin', 52.5, 13.4, '{"displayName":"Rome"}');

-- Everything below runs as user A, the way the app does.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select isnt_empty(
  $$ update public.phase_profiles set solar_return_place = '{"displayName":"Barcelona","lat":41.39,"lon":2.17}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning id $$,
  'A can keep a solar return place on their own person'
);
select is_empty(
  $$ update public.phase_profiles set solar_return_place = '{"displayName":"Barcelona"}'
     where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'A cannot write a place on B''s person'
);
select throws_ok(
  $$ update public.phase_profiles set solar_return_place = '"Barcelona"' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'a place that is not a JSON object is rejected'
);
select throws_ok(
  $$ update public.phase_profiles
     set solar_return_place = jsonb_build_object('displayName', (select string_agg(gen_random_uuid()::text, '') from generate_series(1, 200)))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'an oversized place is rejected'
);

-- Changing the birth details keeps it: where the person spends their birthday doesn't depend on them.
update public.phase_profiles set birth_date = '1990-01-02', birth_place = 'La Plata'
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select solar_return_place->>'displayName' from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Barcelona', 'changing the birth details keeps the place'
);

-- Back to the birthplace.
update public.phase_profiles set solar_return_place = null where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is(
  (select solar_return_place from public.phase_profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  null, 'A can clear the place'
);

-- B's place was untouched by A.
reset role;
select is(
  (select solar_return_place->>'displayName' from public.phase_profiles where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  'Rome', 'B''s place is unchanged'
);

select * from finish();
rollback;
