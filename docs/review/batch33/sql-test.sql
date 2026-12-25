-- Test of 0082 on a SCRATCH Postgres 16 with all migrations. Never run on staging or production.
\set ON_ERROR_STOP on
create or replace function pg_temp.ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', m; end if; raise notice 'ok: %', m; end $$;
create or replace function pg_temp.anon(q text) returns text language plpgsql as $$ declare r text; begin set local role anon; begin execute q into r; r := coalesce(r, 'null'); exception when others then r := 'ERR ' || sqlstate; end; reset role; return r; end $$;
begin;
insert into kisan_safalta(farmer_name,village,crop_or_activity,story_hi,how_helped_hi,contact_phone,is_published) values ('T','v','c','s','h','9000000001',true);
select pg_temp.ok(pg_temp.anon('select contact_phone from kisan_safalta limit 1')='ERR 42501','story phone hidden');
select pg_temp.ok(pg_temp.anon('select * from kisan_safalta limit 1')='ERR 42501','select * refused');
select pg_temp.ok(pg_temp.anon($$select farmer_name from kisan_safalta where farmer_name='T'$$)='T','story still readable');
do $$ begin set local role anon; insert into kisan_safalta(farmer_name,village,crop_or_activity,story_hi,how_helped_hi,contact_phone,is_published,is_featured) values ('N','v','c','s','h','9000000002',false,false); reset role; end $$;
select pg_temp.ok(exists(select 1 from kisan_safalta where farmer_name='N' and contact_phone='9000000002'),'sending a story still works');
select pg_temp.ok(pg_temp.anon('select grid_key from weather_grid_requests limit 1')='ERR 42501','weather table not readable');
select pg_temp.ok(pg_temp.anon($$insert into weather_grid_requests(grid_key,latitude,longitude) values('1.0_1.0',1,1) returning grid_key$$)='ERR 42501','weather table not writable');
select pg_temp.ok(pg_temp.anon('select request_weather_cell(23.8388, 78.7378)::text') not like 'ERR%','request function works');
select pg_temp.ok(exists(select 1 from weather_grid_requests where grid_key='23.8_78.7' and latitude=23.8 and longitude=78.7),'cell rounded, same key format as the app');
update weather_grid_requests set last_requested_at=now()-interval '20 days' where grid_key='23.8_78.7';
select pg_temp.anon('select request_weather_cell(23.81, 78.69)::text');
select pg_temp.ok((select count(*)=1 and max(last_requested_at)>now()-interval '1 minute' from weather_grid_requests where grid_key='23.8_78.7'),'second visit refreshes the same cell');
select pg_temp.anon('select request_weather_cell(51.5, -0.1)::text'), pg_temp.anon('select request_weather_cell(null, 78)::text');
select pg_temp.ok((select count(*) from weather_grid_requests where latitude>38)=0,'outside India ignored');
insert into weather_grid_requests(grid_key,latitude,longitude) select 'x'||g,10,70 from generate_series(1,2000) g;
select pg_temp.anon('select request_weather_cell(10.4, 77.3)::text');
select pg_temp.ok(not exists(select 1 from weather_grid_requests where grid_key='10.4_77.3'),'flood cap holds');
select pg_temp.ok(pg_temp.anon($$select cache_weather_cell('23.8_78.7',23.8,78.7,'{}','[]','[]')::text$$)='ERR 42501','fake forecast refused');
select pg_temp.ok(pg_temp.anon($$select is_admin(gen_random_uuid())::text$$)='ERR 42501','is_admin not public');
insert into auth.users(id,email) values('e0000000-0000-0000-0000-0000000000a1','a@x.in');
insert into profiles(id,full_name,phone,email,auth_uid,auth_provider,is_admin,admin_role) values('a0000000-0000-0000-0000-0000000000a1','Adm',null,'a@x.in','e0000000-0000-0000-0000-0000000000a1','email',true,'editor'),('a0000000-0000-0000-0000-0000000000a2','Far','9000000009',null,null,'phone',false,null);
select ks_create_session('a0000000-0000-0000-0000-0000000000a1') as ta \gset
update app_sessions set via='email' where user_id='a0000000-0000-0000-0000-0000000000a1';
select pg_temp.ok(pg_temp.anon($$select count(*)::text from get_whatsapp_optins('a0000000-0000-0000-0000-0000000000a1')$$) like 'ERR%','opt-ins refused without a session');
select set_config('request.headers', json_build_object('x-ks-session', :'ta')::text, true);
select pg_temp.ok(pg_temp.anon($$select count(*)::text from get_whatsapp_optins('a0000000-0000-0000-0000-0000000000a1')$$)='0','opt-ins work for a signed-in admin');
select pg_temp.ok(pg_temp.anon($$select count(*)::text from get_whatsapp_optins('a0000000-0000-0000-0000-0000000000a2')$$) like 'ERR%','not for a farmer');
insert into listings(user_id,listing_type,category,status,details,latitude,longitude,expires_at) values('a0000000-0000-0000-0000-0000000000a2','offer','equipment','active','{}',23.836312,78.737844,now()+interval '1 day');
select pg_temp.ok((select latitude=23.835 and longitude=78.74 from listings where user_id='a0000000-0000-0000-0000-0000000000a2'),'listing position rounded');
insert into listings(user_id,listing_type,category,status,details,expires_at) values('a0000000-0000-0000-0000-0000000000a2','offer','equipment','active','{"n":1}',now()+interval '1 day');
select pg_temp.ok(exists(select 1 from listings where latitude is null and details->>'n'='1'),'a listing without a position is fine');
rollback;
