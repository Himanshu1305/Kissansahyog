-- Kissan Sahyog - 0083 (Batch 34) follow-ups. Deletes nothing and changes no existing listing. Works with the older website too.
--
-- 1. listing_followups: the admin's work list (who was contacted, which Kissan Mitra has it, note, open / closed). No public access.
-- 2. admin_list_followups(actor): what needs a call. 'renew' = active listings that ended or end within 5 days;
--    'photo' = live offers without a photo. The list is worked out from the listings, so a finished item leaves by itself.
--    A closed 'renew' item is closed for THAT end date only: if the listing is renewed and ends again, it comes back.
-- 3. admin_save_followup, admin_renew_listing: admin + live e-mail session; written to the admin action log.
-- 4. renew_my_listing, add_my_listing_photos: the owner's own buttons on "My listings". They ALWAYS need the owner's
--    live session, whatever the session_enforced switch says.
-- ROLLBACK: supabase/migrations/rollback/0083_followups_rollback.sql

begin;

create table if not exists public.listing_followups (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.listings(id) on delete cascade,
  kind          text not null check (kind in ('renew', 'photo')),
  cycle         date not null default date '2000-01-01', -- renew: the end date it is about; photo: a fixed value
  status        text not null default 'open' check (status in ('open', 'closed')),
  mitra_id      uuid references public.kissan_mitras(id) on delete set null,
  note          text check (char_length(note) <= 300),
  contact_count integer not null default 0,
  contacted_at  timestamptz,
  sent_to_mitra_at timestamptz,
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  unique (listing_id, kind, cycle)
);
alter table public.listing_followups enable row level security;
revoke all on table public.listing_followups from public, anon, authenticated;

create or replace function public.ks_followup_cycle(p_kind text, p_expires timestamptz)
returns date language sql immutable set search_path = public, pg_temp
as $$ select case when p_kind = 'renew' then (p_expires at time zone 'Asia/Kolkata')::date else date '2000-01-01' end $$;
revoke all on function public.ks_followup_cycle(text, timestamptz) from public, anon, authenticated;

create or replace function public.admin_list_followups(p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_rows jsonb; v_mitras jsonb;
begin
  perform public.require_admin_session(p_actor, false);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.expires_at desc, x.listing_id), '[]'::jsonb) into v_rows
  from (
    select k.kind, l.id as listing_id, l.category, l.listing_type, l.details - 'contact_phone' as details,
           coalesce(nullif(btrim(l.village_name), ''), p.village_town) as place, l.created_at, l.expires_at,
           (l.expires_at <= now()) as is_expired, l.contact_click_count,
           p.id as owner_id, p.full_name, p.phone, p.mitra_id as registered_mitra_id,
           coalesce(f.status, 'open') as status, f.mitra_id, f.note, coalesce(f.contact_count, 0) as contact_count,
           f.contacted_at, f.sent_to_mitra_at, f.updated_at
      from public.listings l
      join public.profiles p on p.id = l.user_id
      cross join (values ('renew'), ('photo')) k(kind)
      left join public.listing_followups f
        on f.listing_id = l.id and f.kind = k.kind and f.cycle = public.ks_followup_cycle(k.kind, l.expires_at)
     where l.status = 'active' and l.admin_disabled_at is null
       and not coalesce(p.is_blocked, false)
       and not coalesce(l.is_test_data, false)
       and case k.kind
             when 'renew' then l.expires_at < now() + interval '5 days'
             else l.expires_at > now() and l.listing_type = 'offer' and l.category <> 'labor'
                  and coalesce(jsonb_array_length(case when jsonb_typeof(l.details -> 'photo_urls') = 'array' then l.details -> 'photo_urls' end), 0) = 0
           end
     limit 1000
  ) x;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'display_name', m.display_name, 'area', m.area, 'phone', m.private_phone)
                            order by lower(m.display_name)), '[]'::jsonb) into v_mitras
    from public.kissan_mitras m where m.is_active;
  return jsonb_build_object('rows', v_rows, 'mitras', v_mitras);
end;
$$;

-- p_patch keys (each optional): status 'open'|'closed', mitra_id uuid|null, note text, contacted true, sent_to_mitra true
create or replace function public.admin_save_followup(p_actor uuid, p_listing_id uuid, p_kind text, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_l public.listings%rowtype; v_f public.listing_followups%rowtype; v_cycle date; v_mitra uuid;
begin
  perform public.require_admin_session(p_actor, false);
  if p_kind is null or p_kind not in ('renew', 'photo') or jsonb_typeof(p_patch) is distinct from 'object' then raise exception 'invalid_input'; end if;
  if p_patch ? 'status' and coalesce(p_patch ->> 'status', '') not in ('open', 'closed') then raise exception 'invalid_input'; end if;
  if char_length(coalesce(p_patch ->> 'note', '')) > 300 then raise exception 'invalid_input'; end if;
  select * into v_l from public.listings where id = p_listing_id;
  if not found then raise exception 'not_found'; end if;
  v_mitra := nullif(p_patch ->> 'mitra_id', '')::uuid;
  if v_mitra is not null and not exists (select 1 from public.kissan_mitras where id = v_mitra) then raise exception 'not_found'; end if;
  v_cycle := public.ks_followup_cycle(p_kind, v_l.expires_at);
  insert into public.listing_followups (listing_id, kind, cycle) values (p_listing_id, p_kind, v_cycle) on conflict do nothing;
  update public.listing_followups set
      status        = coalesce(p_patch ->> 'status', status),
      mitra_id      = case when p_patch ? 'mitra_id' then v_mitra else mitra_id end,
      note          = case when p_patch ? 'note' then nullif(btrim(p_patch ->> 'note'), '') else note end,
      contact_count = contact_count + case when (p_patch ->> 'contacted') = 'true' then 1 else 0 end,
      contacted_at  = case when (p_patch ->> 'contacted') = 'true' then now() else contacted_at end,
      sent_to_mitra_at = case when (p_patch ->> 'sent_to_mitra') = 'true' then now() else sent_to_mitra_at end,
      updated_at = now(), updated_by = p_actor
   where listing_id = p_listing_id and kind = p_kind and cycle = v_cycle
   returning * into v_f;
  if p_patch ? 'status' or p_patch ? 'mitra_id' then
    perform public.log_admin_action(p_actor, 'followup_save', 'listing', p_listing_id::text,
      jsonb_build_object('kind', p_kind, 'status', v_f.status, 'mitra', v_f.mitra_id::text));
  end if;
  return to_jsonb(v_f);
end;
$$;

-- 30 more days from now (or from the end date, when that is still ahead). Only within 5 days of the end, so it cannot be stacked.
create or replace function public.ks_renew_listing(p_listing_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v public.listings%rowtype;
begin
  select * into v from public.listings where id = p_listing_id for update;
  if not found then raise exception 'not_found'; end if;
  if v.status <> 'active' or v.admin_disabled_at is not null then raise exception 'invalid_state'; end if;
  if v.expires_at >= now() + interval '5 days' then raise exception 'invalid_state'; end if;
  perform public.ks_assert_not_blocked(v.user_id);
  update public.listings
     set expires_at = greatest(now(), expires_at) + interval '30 days', is_available = true, availability_changed_at = now()
   where id = p_listing_id returning * into v;
  return v.expires_at;
end;
$$;
revoke all on function public.ks_renew_listing(uuid) from public, anon, authenticated;

create or replace function public.admin_renew_listing(p_actor uuid, p_listing_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_end timestamptz;
begin
  perform public.require_admin_session(p_actor, false);
  v_end := public.ks_renew_listing(p_listing_id);
  perform public.log_admin_action(p_actor, 'listing_renew', 'listing', p_listing_id::text, jsonb_build_object('until', v_end::date::text));
  return v_end;
end;
$$;

create or replace function public.ks_require_own_listing(p_actor_id uuid, p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_hash text := public.ks_presented_session_hash(); v_owner uuid;
begin
  if p_actor_id is null or v_hash is null or not exists (
       select 1 from public.app_sessions s
        where s.token_hash = v_hash and s.user_id = p_actor_id and s.revoked_at is null and s.expires_at > now()) then
    raise exception 'not_authenticated';
  end if;
  select user_id into v_owner from public.listings where id = p_listing_id;
  if not found then raise exception 'not_found'; end if;
  if v_owner is distinct from p_actor_id then raise exception 'not_owner'; end if;
end;
$$;
revoke all on function public.ks_require_own_listing(uuid, uuid) from public, anon, authenticated;

create or replace function public.renew_my_listing(p_actor_id uuid, p_listing_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.ks_require_own_listing(p_actor_id, p_listing_id);
  return public.ks_renew_listing(p_listing_id);
end;
$$;

-- Adds photos to a listing that has none. Only files in our own listing-photos bucket, at most 5.
create or replace function public.add_my_listing_photos(p_actor_id uuid, p_listing_id uuid, p_urls text[])
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v public.listings%rowtype; n integer := coalesce(cardinality(p_urls), 0);
begin
  perform public.ks_require_own_listing(p_actor_id, p_listing_id);
  if n < 1 or n > 5 then raise exception 'invalid_input'; end if;
  if exists (select 1 from unnest(p_urls) u
              where u is null or length(u) > 400
                 or u !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/listing-photos/listings/[A-Za-z0-9._/-]+\.jpg$' or u ~ '\.\.') then
    raise exception 'invalid_input';
  end if;
  select * into v from public.listings where id = p_listing_id for update;
  if v.status <> 'active' or v.admin_disabled_at is not null then raise exception 'invalid_state'; end if;
  if cardinality(public.listing_photo_paths(v.details)) > 0 then raise exception 'invalid_state'; end if;
  -- a photo that already belongs to another listing may not be reused (deleting one would remove the other's picture)
  if exists (select 1 from public.listings o where o.id <> p_listing_id and o.details -> 'photo_urls' ?| p_urls) then raise exception 'invalid_input'; end if;
  update public.listings set details = coalesce(details, '{}'::jsonb) || jsonb_build_object('photo_urls', to_jsonb(p_urls)) where id = p_listing_id returning * into v;
  return v.details -> 'photo_urls';
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_list_followups(uuid)', 'admin_save_followup(uuid, uuid, text, jsonb)', 'admin_renew_listing(uuid, uuid)',
                           'renew_my_listing(uuid, uuid)', 'add_my_listing_photos(uuid, uuid, text[])'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
