-- Kissan Sahyog - 0084 (Batch 34) a listing whose village the map cannot find used to have NO position, so "Browse nearby" never showed it.
-- 1. New listings without a position start with the owner's saved position, rounded to 0.01 degree (about 1 km). They stay
--    'pending', so if the map finds the village a moment later, resolve_village still puts the exact village position in.
-- 2. The same for LIVE listings that have no position today (22 on 26 Dec 2026). Nothing is deleted; expired ones get it when renewed.
-- ROLLBACK: supabase/migrations/rollback/0084_listing_position_rollback.sql
begin;
create or replace function public.ks_fill_listing_position()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.latitude is null or new.longitude is null then
    select round(p.latitude::numeric, 2), round(p.longitude::numeric, 2) into new.latitude, new.longitude
      from public.profiles p where p.id = new.user_id and p.latitude is not null and p.longitude is not null;
  end if;
  return new;
end;
$$;
revoke all on function public.ks_fill_listing_position() from public, anon, authenticated;
drop trigger if exists ks_fill_listing_position on public.listings;
create trigger ks_fill_listing_position before insert or update of expires_at on public.listings
  for each row execute function public.ks_fill_listing_position();

update public.listings l
   set latitude = round(p.latitude::numeric, 2), longitude = round(p.longitude::numeric, 2)
  from public.profiles p
 where p.id = l.user_id and p.latitude is not null and p.longitude is not null
   and l.status = 'active' and l.expires_at > now() and (l.latitude is null or l.longitude is null);
commit;
