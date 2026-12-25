-- Batch 32 test of 0081 on a SCRATCH Postgres 16 that has all migrations. Never run on staging or production.
\set ON_ERROR_STOP on
create or replace function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', m; end if; raise notice 'ok: %', m; end $$;
create or replace function pg_temp.call(actor uuid, tok text) returns text language plpgsql as $$
declare r text; begin
  perform set_config('request.headers', case when tok is null then '{}' else json_build_object('x-ks-session', tok)::text end, true);
  set local role anon;
  begin select array_to_string(array(select unnest(public.delete_account(actor)) order by 1), ',') into r; exception when others then r := 'ERR ' || sqlerrm; end;
  reset role; return r; end $$;
insert into auth.users(id,email) values ('e0000000-0000-0000-0000-000000000001','mail@x.in'),('e0000000-0000-0000-0000-000000000002','admin@x.in'),('e0000000-0000-0000-0000-000000000003','other@x.in');
insert into auth.identities(user_id) select id from auth.users;
insert into profiles(id,full_name,phone,email,auth_uid,auth_provider,is_admin,admin_role) values
 ('a0000000-0000-0000-0000-000000000001','Farmer A','9000000001',null,null,'phone',false,null),
 ('a0000000-0000-0000-0000-000000000002','Farmer B','9000000002',null,null,'phone',false,null),
 ('a0000000-0000-0000-0000-000000000003','Mail C','9000000003','mail@x.in','e0000000-0000-0000-0000-000000000001','email',false,null),
 ('a0000000-0000-0000-0000-000000000004','Admin D',null,'admin@x.in','e0000000-0000-0000-0000-000000000002','email',true,'super'),
 ('a0000000-0000-0000-0000-000000000005','Other E',null,'other@x.in','e0000000-0000-0000-0000-000000000003','email',false,null);
insert into listings(user_id,listing_type,category,status,details,expires_at) select u::uuid,'offer','equipment',s,jsonb_build_object('photo_urls',jsonb_build_array('https://h/storage/v1/object/public/listing-photos/listings/'||p)),e from (values
 ('a0000000-0000-0000-0000-000000000001','active','a1.jpg',now()+interval '9 days'),
 ('a0000000-0000-0000-0000-000000000001','closed','a2.jpg',now()-interval '9 days'),
 ('a0000000-0000-0000-0000-000000000001','disabled','shared.jpg',now()+interval '9 days'),
 ('a0000000-0000-0000-0000-000000000002','active','shared.jpg',now()+interval '9 days'),
 ('a0000000-0000-0000-0000-000000000003','active','c1.jpg',now()+interval '9 days')) v(u,s,p,e);
insert into storage.objects(bucket_id,name) select 'listing-photos','listings/'||n from unnest(array['a1.jpg','a2.jpg','shared.jpg','c1.jpg']) n;
insert into alert_subscriptions(phone,pincode,consent_text) values ('9000000001','470002','x'),('9000000002','470002','x'),('9000000003','470002','x');
insert into login_attempts(identifier,success) values ('9000000001',true),('9000000002',true),('mail@x.in',false);
insert into otp_tickets(phone,purpose,token_hash) values ('9000000001','login','h1'),('9000000002','login','h2');
select ks_create_session('a0000000-0000-0000-0000-000000000001') as ta, ks_create_session('a0000000-0000-0000-0000-000000000002') as tb, ks_create_session('a0000000-0000-0000-0000-000000000003') as tc, ks_create_session('a0000000-0000-0000-0000-000000000004') as td, ks_create_session('a0000000-0000-0000-0000-000000000005') as te \gset
select pg_temp.ok(not auth_flag('session_enforced'),'session_enforced is OFF during the first part');
begin;
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000001',null)='ERR not_authenticated','attack: no login');
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000001',:'tb')='ERR not_authenticated','attack: logged in as somebody else');
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000001',repeat('x',50))='ERR not_authenticated','attack: made-up token');
select pg_temp.ok(pg_temp.call(null,:'ta')='ERR not_authenticated','null id');
update app_sessions set expires_at=now()-interval '1 minute' where user_id='a0000000-0000-0000-0000-000000000005';
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000005',:'te')='ERR not_authenticated','expired login');
update app_sessions set expires_at=now()+interval '1 day', revoked_at=now() where user_id='a0000000-0000-0000-0000-000000000005';
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000005',:'te')='ERR not_authenticated','logged-out login');
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000004',:'td')='ERR admin_cannot_delete','admin refused');
select pg_temp.ok((select count(*) from profiles where id::text like 'a0000000%')=5 and (select count(*) from auth.users)=3 and (select count(*) from listings where user_id::text like 'a0000000%')=5,'nothing changed after all refusals');
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000001',:'ta')='listings/a1.jpg,listings/a2.jpg,listings/shared.jpg','phone user deletes; every photo path returned');
select pg_temp.ok(not exists(select 1 from profiles where id='a0000000-0000-0000-0000-000000000001') and not exists(select 1 from listings where user_id='a0000000-0000-0000-0000-000000000001') and not exists(select 1 from app_sessions where user_id='a0000000-0000-0000-0000-000000000001'),'profile, listings, sessions gone');
select pg_temp.ok((select array_agg(phone order by phone) from alert_subscriptions)=array['9000000002','9000000003'] and not exists(select 1 from login_attempts where identifier='9000000001') and (select count(*) from otp_tickets)=1,'only this number''s sign-up, attempts and tickets gone');
select pg_temp.ok(listing_photo_deletable('listings/a1.jpg') and listing_photo_deletable('listings/a2.jpg') and not listing_photo_deletable('listings/shared.jpg') and not listing_photo_deletable('listings/c1.jpg'),'own photos removable; a photo another listing uses is protected');
set local role anon; delete from storage.objects where bucket_id='listing-photos'; reset role;
select pg_temp.ok((select array_agg(name order by name) from storage.objects)=array['listings/c1.jpg','listings/shared.jpg'],'the storage rule lets the app remove exactly the two files');
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000001',:'ta')='ERR not_authenticated','second delete refused');
update site_settings set value='true' where key in ('otp_required','session_enforced');
select pg_temp.ok(auth_flag('session_enforced') and auth_flag('otp_required'),'switches ON for the second part');
select pg_temp.ok(pg_temp.call('a0000000-0000-0000-0000-000000000003',:'tc')='listings/c1.jpg','e-mail user deletes with session_enforced ON');
select pg_temp.ok(not exists(select 1 from auth.users where email='mail@x.in') and (select count(*) from auth.identities)=2 and (select count(*) from auth.users)=2,'e-mail login gone, other logins kept');
select pg_temp.ok(exists(select 1 from alert_subscriptions where phone='9000000003'),'unproven number of an e-mail account: sign-up kept');
select pg_temp.ok(exists(select 1 from profiles where id='a0000000-0000-0000-0000-000000000002') and exists(select 1 from listings where user_id='a0000000-0000-0000-0000-000000000002'),'other farmer untouched');
rollback;
