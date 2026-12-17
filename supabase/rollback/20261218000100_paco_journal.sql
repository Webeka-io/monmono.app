-- Repli conservateur après arrêt des envois et repli des offres de synthèse.
-- Aucun retrait d’accord ni effacement du compte ne doit être ignoré en V1.
begin;
set local lock_timeout='5s';
alter table public.messages disable trigger paco_enqueue;
revoke execute on function public.paco_journal(uuid,text,jsonb) from service_role;
revoke select on public.paco_preferences,public.paco_days,public.paco_pending
  from authenticated,service_role;

-- Le client V1 efface directement la conversation sans connaître le journal.
create function public.paco_forget_legacy() returns trigger
  language plpgsql security definer set search_path='' as $$
begin
  update public.paco_preferences set epoch=epoch+1, memory_since=clock_timestamp()
    where user_id=old.user_id;
  delete from public.paco_days where user_id=old.user_id;
  delete from public.paco_pending where user_id=old.user_id;
  return old;
end $$;
revoke all on function public.paco_forget_legacy() from public,anon,authenticated,service_role;
create trigger paco_forget_legacy after delete on public.conversations
  for each row execute function public.paco_forget_legacy();
notify pgrst, 'reload schema';
commit;
