-- Where a saved person's solar return was last cast (#184), so the Solar return page reopens on the
-- place the reader chose rather than the birthplace. Null: the birthplace. The app stores the place's
-- name and coordinates only.
alter table public.phase_profiles
  add column solar_return_place jsonb check (
    jsonb_typeof(solar_return_place) = 'object' and pg_column_size(solar_return_place) <= 2048
  );
