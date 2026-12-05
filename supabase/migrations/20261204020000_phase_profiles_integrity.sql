-- Full place names from the geocoder can exceed 300 characters.
alter table public.phase_profiles
  drop constraint phase_profiles_birth_place_check,
  add constraint phase_profiles_birth_place_check check (char_length(birth_place) between 1 and 1000);

-- One saved person per name (ignoring case and surrounding spaces) per account.
create unique index phase_profiles_unique_name_idx
  on public.phase_profiles (user_id, lower(btrim(name)))
  where not is_self;

-- A reading links to a person only while it matches their saved details.
-- When those details change, unlink the readings calculated from the old ones.
create function public.phase_unlink_outdated_readings()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.phase_saved_readings
    set profile_id = null
    where profile_id = old.id and user_id = old.user_id;
  return new;
end;
$$;

revoke execute on function public.phase_unlink_outdated_readings() from public, anon, authenticated;

create trigger phase_profiles_details_changed
  after update of birth_date, birth_time, birth_place, lat, lon on public.phase_profiles
  for each row
  when (
    old.birth_date is distinct from new.birth_date
    or old.birth_time is distinct from new.birth_time
    or old.birth_place is distinct from new.birth_place
    or old.lat is distinct from new.lat
    or old.lon is distinct from new.lon
  )
  execute function public.phase_unlink_outdated_readings();
