-- Rouvrir le journal uniquement avec le code V2, avant les offres de synthèse.
begin;
set local lock_timeout='5s';
drop trigger paco_forget_legacy on public.conversations;
drop function public.paco_forget_legacy();
alter table public.messages enable trigger paco_enqueue;
-- Ne pas utiliser comme contexte de datation des messages saisis pendant le repli.
update public.paco_preferences set epoch=epoch+1, memory_since=clock_timestamp() where journal;
grant select on public.paco_preferences,public.paco_days,public.paco_pending to authenticated,service_role;
grant execute on function public.paco_journal(uuid,text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
