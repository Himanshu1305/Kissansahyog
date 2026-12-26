-- Rollback of 0083. The follow-up notes are lost; listings, renewals already given and photos already added stay.
begin;
drop function if exists public.admin_list_followups(uuid);
drop function if exists public.admin_save_followup(uuid, uuid, text, jsonb);
drop function if exists public.admin_renew_listing(uuid, uuid);
drop function if exists public.renew_my_listing(uuid, uuid);
drop function if exists public.add_my_listing_photos(uuid, uuid, text[]);
drop function if exists public.ks_require_own_listing(uuid, uuid);
drop function if exists public.ks_renew_listing(uuid);
drop table if exists public.listing_followups;
drop function if exists public.ks_followup_cycle(text, timestamptz);
commit;
notify pgrst, 'reload schema';
