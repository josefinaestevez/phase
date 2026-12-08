-- Row-level security limits whose rows an account writes, not how many (#122). Cap each account at
-- 500 saved readings and 100 saved people. Rejected inserts raise PH001, which the app shows as "full".
create function public.phase_enforce_row_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  max_rows constant integer := tg_argv[0]::integer;
  already_stored boolean;
  stored integer;
begin
  -- One insert at a time per account and table, so concurrent requests can't pass the cap together.
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || new.user_id::text, 0));

  -- An upsert fires this even when it will only update (a retried save): that adds no row.
  execute format('select exists (select 1 from public.%I where id = $1)', tg_table_name)
    into already_stored using new.id;
  if already_stored then
    return new;
  end if;

  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into stored using new.user_id;
  if stored >= max_rows then
    raise exception 'row limit reached for %', tg_table_name using errcode = 'PH001';
  end if;
  return new;
end;
$$;

revoke execute on function public.phase_enforce_row_limit() from public, anon, authenticated;

create trigger phase_saved_readings_row_limit
  before insert on public.phase_saved_readings
  for each row execute function public.phase_enforce_row_limit('500');

create trigger phase_profiles_row_limit
  before insert on public.phase_profiles
  for each row execute function public.phase_enforce_row_limit('100');
