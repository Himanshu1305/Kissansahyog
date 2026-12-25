-- Kisan Sahyog - 0082 (Batch 33) small lock-downs. Apply WITH or right AFTER the Batch 33 website release: the older website reads every column of
-- kisan_safalta (its success-stories page would show an error) and writes weather cells directly (that write is best effort and would just fail).
--
-- 1. kisan_safalta.contact_phone: no longer readable with the public key. Sending a story still works.
-- 2. weather_grid_requests: nobody can read or write it with the public key. The app calls request_weather_cell(lat, lon), which rounds the
--    position itself (0.1 degree), accepts only the India area and stops adding NEW cells at 2000 (the refresh job fetches every cell).
-- 3. cache_weather_cell: closed to the public key. Anyone could store a made-up forecast for any place. A visitor in a new cell sees the live
--    forecast the app fetched itself; the refresh job fills the shared copy.
-- 4. is_admin(uuid): it was missing, so "answer a farmer's question" and "WhatsApp opt-ins" in the admin console always failed. It now uses the
--    same rule as every other admin function (live e-mail session).
-- 5. listings: latitude / longitude are rounded to the nearest 0.005 degree (moves less than 400 m) on every new or moved listing, whatever the app sends.
--    Existing rows are NOT touched.
--
-- No row is deleted or changed. ROLLBACK: supabase/migrations/rollback/0082_lock_down_rollback.sql

begin;

-- 1 ---------------------------------------------------------------------------------------------------------
revoke select on table public.kisan_safalta from anon, authenticated;
grant select (id, farmer_name, village, district, crop_or_activity, story_hi, story_en, income_before, income_after,
              how_helped_hi, how_helped_en, photo_url, is_published, is_featured, published_at, created_at)
  on table public.kisan_safalta to anon, authenticated;

-- 2 ---------------------------------------------------------------------------------------------------------
drop policy if exists wgr_read on public.weather_grid_requests;
drop policy if exists wgr_insert on public.weather_grid_requests;
drop policy if exists wgr_update on public.weather_grid_requests;
revoke all on table public.weather_grid_requests from public, anon, authenticated;

create or replace function public.request_weather_cell(p_lat double precision, p_lon double precision)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_lat numeric := round(p_lat::numeric, 1);
  v_lon numeric := round(p_lon::numeric, 1);
  v_key text;
begin
  if v_lat is null or v_lon is null or v_lat not between 6 and 38 or v_lon not between 68 and 98 then return; end if;
  v_key := to_char(v_lat, 'FM990.0') || '_' || to_char(v_lon, 'FM990.0');
  update public.weather_grid_requests set last_requested_at = now() where grid_key = v_key;
  if found then return; end if;
  if (select count(*) from public.weather_grid_requests) >= 2000 then return; end if;
  insert into public.weather_grid_requests (grid_key, latitude, longitude, last_requested_at)
  values (v_key, v_lat, v_lon, now()) on conflict (grid_key) do update set last_requested_at = now();
end;
$$;
revoke all on function public.request_weather_cell(double precision, double precision) from public;
grant execute on function public.request_weather_cell(double precision, double precision) to anon, authenticated, service_role;

-- 3 ---------------------------------------------------------------------------------------------------------
revoke all on function public.cache_weather_cell(text, double precision, double precision, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.cache_weather_cell(text, double precision, double precision, jsonb, jsonb, jsonb) to service_role;

-- 4 ---------------------------------------------------------------------------------------------------------
create or replace function public.is_admin(p_actor_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.require_admin_session(p_actor_id, false); -- raises not_admin / session_required / admin_email_required
  return true;
end;
$$;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;

-- 5 ---------------------------------------------------------------------------------------------------------
create or replace function public.ks_round_listing_position()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.latitude := round(new.latitude * 200) / 200;
  new.longitude := round(new.longitude * 200) / 200;
  return new;
end;
$$;
revoke all on function public.ks_round_listing_position() from public, anon, authenticated;
drop trigger if exists ks_round_listing_position on public.listings;
create trigger ks_round_listing_position
  before insert or update of latitude, longitude on public.listings
  for each row execute function public.ks_round_listing_position();

commit;

notify pgrst, 'reload schema';
