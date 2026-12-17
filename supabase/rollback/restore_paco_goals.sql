begin;
grant select on public.paco_goal_events to authenticated,service_role;
grant execute on function public.paco_goal_action(uuid,text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
