-- Test of 0083 + 0084 on a SCRATCH Postgres 16 with all migrations. Never run on staging or production.
\set ON_ERROR_STOP on
create or replace function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', m; end if; raise notice 'ok: %', m; end $$;
create or replace function pg_temp.anon(q text) returns text language plpgsql as $$ declare r text; begin set local role anon; begin execute q into r; r := coalesce(r, 'null'); exception when others then r := 'ERR ' || sqlerrm; end; reset role; return r; end $$;
begin;
insert into auth.users(id,email) values('e0000000-0000-0000-0000-0000000000a1','a@x.in');
insert into profiles(id,full_name,phone,email,auth_uid,auth_provider,is_admin,admin_role) values('a0000000-0000-0000-0000-0000000000a1','Adm',null,'a@x.in','e0000000-0000-0000-0000-0000000000a1','email',true,'editor');
insert into profiles(id,full_name,phone,auth_provider,village_town,latitude,longitude) values('a0000000-0000-0000-0000-0000000000a2','Far','9000000009','phone','देवरी',23.3912,79.0188),('a0000000-0000-0000-0000-0000000000a3','Other','9000000008','phone','X',null,null);
insert into kissan_mitras(id,display_name,area,private_phone) values('c0000000-0000-0000-0000-000000000001','M1','Deori','9000000007');
insert into listings(id,user_id,listing_type,category,status,details,expires_at,geocoding_status,village_name) values
 ('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-0000000000a2','requirement','labor','active','{"contact_phone":"9999999999","worker_count":5}',now()-interval '3 days','pending','देवरी'),
 ('b0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-0000000000a2','offer','equipment','active','{}',now()+interval '20 days','pending','देवरी'),
 ('b0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-0000000000a3','offer','equipment','active','{"photo_urls":["https://abc.supabase.co/storage/v1/object/public/listing-photos/listings/z/0.jpg"]}',now()+interval '2 days','pending','Q');
select pg_temp.ok((select latitude=23.39 and longitude=79.02 and geocoding_status='pending' from listings where id='b0000000-0000-0000-0000-000000000002'),'owner position used');
select pg_temp.ok((select latitude is null from listings where id='b0000000-0000-0000-0000-000000000003'),'owner without a position: still fine');
select pg_temp.anon($$select resolve_village('देवरी','Sagar',23.5,79.1,'d')::text$$);
select pg_temp.ok((select latitude=23.5 from listings where id='b0000000-0000-0000-0000-000000000002'),'a village found later still wins');
select pg_temp.ok(pg_temp.anon('select count(*)::text from listing_followups') like 'ERR permission%','work list not public');
select pg_temp.ok(pg_temp.anon($$select admin_list_followups('a0000000-0000-0000-0000-0000000000a1')::text$$)='ERR session_required','list needs a session');
select pg_temp.ok(pg_temp.anon($$select ks_renew_listing('b0000000-0000-0000-0000-000000000001')::text$$) like 'ERR permission%','inner renew not public');
select ks_create_session('a0000000-0000-0000-0000-0000000000a1') as ta \gset
update app_sessions set via='email' where user_id='a0000000-0000-0000-0000-0000000000a1';
select ks_create_session('a0000000-0000-0000-0000-0000000000a2') as tf \gset
select set_config('request.headers', json_build_object('x-ks-session', :'tf')::text, true);
select pg_temp.ok(pg_temp.anon($$select admin_list_followups('a0000000-0000-0000-0000-0000000000a2')::text$$)='ERR not_admin','not for a farmer');
select pg_temp.ok(pg_temp.anon($$select renew_my_listing('a0000000-0000-0000-0000-0000000000a3','b0000000-0000-0000-0000-000000000003')::text$$)='ERR not_authenticated','cannot act as someone else');
select pg_temp.ok(pg_temp.anon($$select renew_my_listing('a0000000-0000-0000-0000-0000000000a2','b0000000-0000-0000-0000-000000000003')::text$$)='ERR not_owner','cannot renew another listing');
select pg_temp.ok(pg_temp.anon($$select renew_my_listing('a0000000-0000-0000-0000-0000000000a2','b0000000-0000-0000-0000-000000000002')::text$$)='ERR invalid_state','not before the last 5 days');
select set_config('request.headers', json_build_object('x-ks-session', :'ta')::text, true);
create temp table r as select admin_list_followups('a0000000-0000-0000-0000-0000000000a1') j;
select pg_temp.ok((select jsonb_array_length(j->'rows')=3 from r),'three items: ended labour, ending machine, machine without photo');
select pg_temp.ok((select not (j::text like '%9999999999%') and j::text like '%9000000009%' from r),'owner phone shown, listing contact number not repeated');
select pg_temp.ok((select jsonb_array_length(j->'mitras')=1 from r),'mitras listed');
select admin_save_followup('a0000000-0000-0000-0000-0000000000a1','b0000000-0000-0000-0000-000000000001','renew','{"mitra_id":"c0000000-0000-0000-0000-000000000001","note":"call","contacted":true}');
select admin_save_followup('a0000000-0000-0000-0000-0000000000a1','b0000000-0000-0000-0000-000000000001','renew','{"status":"closed"}');
select pg_temp.ok((select status='closed' and mitra_id is not null and note='call' and contact_count=1 from listing_followups),'saved, a later save keeps the rest');
select pg_temp.ok(pg_temp.anon($$select admin_save_followup('a0000000-0000-0000-0000-0000000000a1','b0000000-0000-0000-0000-000000000001','x','{}')::text$$)='ERR invalid_input','bad kind refused');
select admin_renew_listing('a0000000-0000-0000-0000-0000000000a1','b0000000-0000-0000-0000-000000000001');
select pg_temp.ok((select expires_at between now()+interval '29 days' and now()+interval '31 days' and latitude is not null from listings where id='b0000000-0000-0000-0000-000000000001'),'renewed for 30 days, position kept');
select pg_temp.ok(not exists(select 1 from jsonb_array_elements(admin_list_followups('a0000000-0000-0000-0000-0000000000a1')->'rows') x where x->>'listing_id'='b0000000-0000-0000-0000-000000000001'),'renewed item leaves the list');
update listings set expires_at=now()+interval '1 day' where id='b0000000-0000-0000-0000-000000000001';
select pg_temp.ok(exists(select 1 from jsonb_array_elements(admin_list_followups('a0000000-0000-0000-0000-0000000000a1')->'rows') x where x->>'listing_id'='b0000000-0000-0000-0000-000000000001' and x->>'status'='open'),'comes back open when it ends again');
select pg_temp.ok((select count(*)=1 from admin_actions where action='listing_renew'),'renew logged');
select set_config('request.headers', json_build_object('x-ks-session', :'tf')::text, true);
select pg_temp.ok(pg_temp.anon($$select renew_my_listing('a0000000-0000-0000-0000-0000000000a2','b0000000-0000-0000-0000-000000000001')::text$$) not like 'ERR%','the owner can renew');
select pg_temp.ok(pg_temp.anon($$select add_my_listing_photos('a0000000-0000-0000-0000-0000000000a2','b0000000-0000-0000-0000-000000000002',array['https://evil.example/x.jpg'])::text$$)='ERR invalid_input','outside picture refused');
select pg_temp.ok(pg_temp.anon($$select add_my_listing_photos('a0000000-0000-0000-0000-0000000000a2','b0000000-0000-0000-0000-000000000002',array['https://abc.supabase.co/storage/v1/object/public/listing-photos/listings/z/0.jpg'])::text$$)='ERR invalid_input','another listing''s picture refused');
select pg_temp.ok(pg_temp.anon($$select add_my_listing_photos('a0000000-0000-0000-0000-0000000000a2','b0000000-0000-0000-0000-000000000002',array['https://abc.supabase.co/storage/v1/object/public/listing-photos/listings/q/0-a1.jpg'])::text$$) not like 'ERR%','the owner can add a photo');
select pg_temp.ok((select status='active' from listings where id='b0000000-0000-0000-0000-000000000001') and (select count(*)=3 from listings where user_id in ('a0000000-0000-0000-0000-0000000000a2','a0000000-0000-0000-0000-0000000000a3')),'nothing deleted');
select ('{"a":1}'::jsonb); 
delete from profiles where false;
rollback;
