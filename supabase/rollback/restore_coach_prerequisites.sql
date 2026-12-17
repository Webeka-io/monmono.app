-- Après 20261217135634_coach_prerequisites.sql, avant toute remise en service.
begin;
grant select on public.practice_sessions,public.practice_attempts,public.practice_preferences,
  public.practice_reminders,public.practice_quality to authenticated;
grant select,insert,delete on public.practice_sessions,public.practice_attempts,
  public.practice_preferences,public.practice_reminders,public.practice_quality,
  public.practice_requests,public.practice_oral_locks to service_role;
grant update on public.practice_sessions,public.practice_preferences,public.practice_reminders to service_role;
grant update (review_of) on public.practice_quality to service_role;
grant update (expires_at) on public.practice_oral_locks to service_role;
grant execute on function
  public.write_practice(uuid,jsonb,boolean),public.lock_practice_oral(uuid,uuid,integer,uuid),
  public.set_practice_days(uuid,integer[]),public.forget_practice(uuid),
  public.reserve_identified_quota(uuid,text,int,int,uuid),public.voice_ledger(uuid,text,jsonb),
  public.quota_v2(uuid,jsonb),public.finish_quota_v2(uuid,boolean,int,int),
  public.paco_cost_action(text,text,jsonb),public.paco_gateway_action(text,text,jsonb)
to service_role;
notify pgrst, 'reload schema';
commit;
