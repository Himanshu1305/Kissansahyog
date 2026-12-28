-- Rollback of 0084: stops the automatic position. Positions already given stay.
begin;
drop trigger if exists ks_fill_listing_position on public.listings;
drop function if exists public.ks_fill_listing_position();
commit;
