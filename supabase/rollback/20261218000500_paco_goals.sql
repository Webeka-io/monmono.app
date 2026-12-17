-- Revert the application first. Keep journal reconciliation and erasure active.
-- No data is replayed, no schema, event or historical message is deleted.
begin;
revoke execute on function public.paco_goal_action(uuid,text,jsonb) from service_role;
revoke select on public.paco_goal_events from authenticated,service_role;
notify pgrst,'reload schema';
commit;
