-- Rollback of 0082_lock_down.sql (Batch 33). WARNING: re-opens the public access described there. Positions already rounded stay rounded.
begin;
grant select on table public.kisan_safalta to anon, authenticated;
grant select, insert, update, delete on table public.weather_grid_requests to anon, authenticated;
drop policy if exists wgr_read on public.weather_grid_requests;
drop policy if exists wgr_insert on public.weather_grid_requests;
drop policy if exists wgr_update on public.weather_grid_requests;
create policy wgr_read on public.weather_grid_requests for select using (true);
create policy wgr_insert on public.weather_grid_requests for insert with check (true);
create policy wgr_update on public.weather_grid_requests for update using (true) with check (true);
drop function if exists public.request_weather_cell(double precision, double precision);
grant execute on function public.cache_weather_cell(text, double precision, double precision, jsonb, jsonb, jsonb) to anon, authenticated;
drop function if exists public.is_admin(uuid);
drop trigger if exists ks_round_listing_position on public.listings;
drop function if exists public.ks_round_listing_position();
commit;
notify pgrst, 'reload schema';
