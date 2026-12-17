-- Repli conservateur de work (20261216000200 à 20261217135634 inclus).
-- Après retour du journal et des offres vocales, arrêter les traitements.
-- Les tables, le retrait du consentement, les preuves et les purges restent
-- intacts. Le code V1 peut toujours lire ses droits et ses anciens quotas.
begin;
set local lock_timeout='5s';
lock table paco_finance.calls, paco_voice.calls, public.quotas in access exclusive mode;
do $$
begin
  if exists(select from paco_voice.calls where state<>'settled')
     or exists(select from paco_finance.calls where technical='reserved' and transport='gateway')
     or exists(select from public.quotas q join billing_private.quota_operations using(id)
               where q.success is null and q.created_at>now()-interval '10 minutes')
  then raise exception 'coach_operation_in_progress'; end if;
end $$;

revoke all on public.practice_sessions,public.practice_attempts,
  public.practice_preferences,public.practice_reminders,public.practice_quality,
  public.practice_requests,public.practice_oral_locks from authenticated,service_role;
revoke execute on function
  public.write_practice(uuid,jsonb,boolean),public.lock_practice_oral(uuid,uuid,integer,uuid),
  public.set_practice_days(uuid,integer[]),public.forget_practice(uuid),
  public.reserve_identified_quota(uuid,text,int,int,uuid),public.voice_ledger(uuid,text,jsonb),
  public.quota_v2(uuid,jsonb),public.finish_quota_v2(uuid,boolean,int,int),
  public.paco_cost_action(text,text,jsonb),public.paco_gateway_action(text,text,jsonb)
from service_role;
notify pgrst, 'reload schema';
commit;
