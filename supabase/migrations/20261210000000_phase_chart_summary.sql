-- The plain-words summary of a saved person's birth chart (#167), so it isn't asked for again.
-- One per person, as the app stores it (the text, plus what it was written for).
alter table public.phase_profiles
  add column chart_summary jsonb check (
    jsonb_typeof(chart_summary) = 'object' and pg_column_size(chart_summary) <= 16384
  );

-- It describes the chart of the saved details: when those change, it goes.
create function public.phase_clear_outdated_chart_summary()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.chart_summary := null;
  return new;
end;
$$;

revoke execute on function public.phase_clear_outdated_chart_summary() from public, anon, authenticated;

create trigger phase_profiles_clear_chart_summary
  before update of birth_date, birth_time, birth_place, lat, lon on public.phase_profiles
  for each row
  when (
    old.birth_date is distinct from new.birth_date
    or old.birth_time is distinct from new.birth_time
    or old.birth_place is distinct from new.birth_place
    or old.lat is distinct from new.lat
    or old.lon is distinct from new.lon
  )
  execute function public.phase_clear_outdated_chart_summary();
