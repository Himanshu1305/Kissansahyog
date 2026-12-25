-- Rollback of 0081_account_deletion.sql (Batch 32): puts back the function as it was after 0066.
-- WARNING: this brings back the old weakness (anyone who knows a profile id can delete that account while session_enforced is OFF).
-- Accounts already deleted stay deleted.
begin;
drop function if exists public.delete_account(uuid);
create function public.delete_account(p_actor_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_exists boolean;
begin
  perform public.require_actor(p_actor_id);
  select true into v_exists from public.profiles where id = p_actor_id;
  if not found then
    raise exception 'not_authorized';
  end if;
  delete from public.profiles where id = p_actor_id; -- cascades listings
  return true;
end;
$$;
grant execute on function public.delete_account(uuid) to anon, authenticated, service_role;
commit;
notify pgrst, 'reload schema';
