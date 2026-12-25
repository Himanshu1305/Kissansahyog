-- Kisan Sahyog - 0081 (Batch 32) account deletion really deletes, and only for the person who is logged in.
--
-- BEFORE: delete_account(p_actor_id) removed only the profile (and, by cascade, its listings), and while the switch
-- session_enforced is OFF it accepted any profile id from anyone. Profile ids are visible in public listing rows (listings.user_id).
--
-- NOW delete_account(p_actor_id):
--   * ALWAYS needs a live session token of that same person (header x-ks-session), whatever session_enforced says.
--     No token / another person's token / expired / logged out -> 'not_authenticated' and nothing is changed.
--   * refuses an admin account ('admin_cannot_delete'), so the site can never lose its last admin by accident.
--   * in ONE transaction (all or nothing) removes: the profile, its listings and their child rows, its sessions, its mela interests
--     (cascades); the e-mail + password login (auth.users, which cascades to its identities and sessions); saved sign-in attempts
--     and unused OTP tickets for its number / e-mail; the daily-update sign-up of its OTP-verified number; the private claim number on
--     a cold-storage entry it claimed.
--   * queues the photo files of ALL its listings (active, closed, disabled, expired) in listing_photo_deletions and returns their
--     paths. Files cannot be removed in SQL (Supabase refuses it, see 0065 section 6): the app removes them right after, and
--     scripts/sweep-deleted-photos.mjs (scheduled job) removes any the app could not.
--
-- The return type changes from boolean to text[], so the function is dropped and recreated. An older website / app only looks at the
-- error, so it keeps working (a stale login is asked to log in again).
-- NOT changed: session_enforced, otp_required, every other function.
--
-- ROLLBACK: supabase/migrations/rollback/0081_account_deletion_rollback.sql (deleted accounts stay deleted).

begin;

drop function if exists public.delete_account(uuid);
create function public.delete_account(p_actor_id uuid)
returns text[]
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_hash  text := public.ks_presented_session_hash();
  v_p     public.profiles%rowtype;
  v_paths text[];
begin
  perform public.require_actor(p_actor_id);
  if p_actor_id is null or v_hash is null or not exists (
       select 1 from public.app_sessions s
        where s.token_hash = v_hash and s.user_id = p_actor_id
          and s.revoked_at is null and s.expires_at > now()) then
    raise exception 'not_authenticated';
  end if;

  select * into v_p from public.profiles where id = p_actor_id for update;
  if not found then raise exception 'not_authenticated'; end if;
  if coalesce(v_p.is_admin, false) then raise exception 'admin_cannot_delete'; end if;

  select coalesce(array_agg(distinct x.path), '{}'::text[]) into v_paths
    from public.listings l cross join lateral unnest(public.listing_photo_paths(l.details)) as x(path)
   where l.user_id = p_actor_id;
  -- before the profile goes: the queue function checks the session too, and the session is removed with the profile
  perform public.queue_listing_photo_deletions(p_actor_id, v_paths);

  update public.cold_storage_directory set claim_phone = null where claimed_by = p_actor_id;
  delete from public.login_attempts
   where identifier in (coalesce(v_p.phone, ''), lower(coalesce(v_p.email, ''))) and identifier <> '';
  if v_p.phone is not null then
    delete from public.otp_tickets where phone = v_p.phone;
    -- only a number proven by OTP: an e-mail account's number was typed in and may be somebody else's
    if v_p.auth_provider = 'phone' then
      delete from public.alert_subscriptions where phone = v_p.phone;
    end if;
  end if;

  delete from public.profiles where id = p_actor_id;
  if v_p.auth_uid is not null then
    delete from auth.users where id = v_p.auth_uid;
  end if;
  return v_paths;
end;
$$;
revoke all on function public.delete_account(uuid) from public;
grant execute on function public.delete_account(uuid) to anon, authenticated, service_role;

commit;

notify pgrst, 'reload schema';
