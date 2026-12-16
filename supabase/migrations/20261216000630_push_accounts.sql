-- Successful authentication may precede onboarding and the first page with
-- JavaScript. Never transfer an installation or revoke another device.
create function public.push_account(p_device text,p_user uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
 select s.student into owner_id from paco_push.preferences s
   join paco_push.devices d on d.student=s.student
   where d.installation=p_device and d.revoked_at is null for update of s;
 if owner_id is null then return false; end if;
 if owner_id=p_user then return true; end if;
 perform paco_push.revoke_device(p_device);
 return false;
end $$;
revoke all on function public.push_account(text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.push_account(text,uuid) to service_role;

-- A playhead update, replay or background fetch is not an exercise.
do $$
begin
 if to_regclass('studio.paco_video_progress') is not null then
   create trigger push_video after update of answered_at on studio.paco_video_progress
     for each row when (old.answered_at is null and new.answered_at is not null)
     execute function paco_push.record_activity();
 end if;
end $$;

-- Distinct redacted difficulties must not become the same recurring obstacle.
-- Keep presence and opaque item IDs only, never the source text or its hash.
create or replace function public.push_facts(p_user uuid,p_now timestamptz)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'settings',jsonb_build_object('topics',s.topics,'timezone',s.timezone,'time',to_char(s.local_time,'HH24:MI'),'detailed',s.detailed),
  'revision',s.revision,'lastActivity',s.activity,'activatedAt',s.activated_at,'profileRevision',p.revision,
  'entitlement',(select jsonb_build_object('status',e.status,'current_period_end',e.current_period_end,'pilot',e.pilot)
   from public.entitlements e where e.user_id=p_user),
  'data',jsonb_build_object(
    'profile',jsonb_build_object('gearbox',p.data#>'{profile,gearbox}','stage',p.data#>'{profile,stage}','exam',p.data#>'{profile,exam}',
      'nextLesson',p.data#>'{profile,nextLesson}','ready',p.data#>'{profile,ready}','name','','initialMinutes',null,'ai',false,'step',0),
    'theme',p.data->'theme','draft',null,
    'notes',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',n->'id','date',n->'date','kind',n->'kind','skill',n->'skill',
      'objectiveId',n->'objectiveId','origin',n->'origin','text',case when btrim(n->>'text')<>'' then 'text-'||(n->>'id') else '' end)) ||
      jsonb_build_object('skill',n->'skill')) from jsonb_array_elements(p.data->'notes') n),'[]'),
    'lessons',coalesce((select jsonb_agg(jsonb_build_object(
      'id',l->'id','date',l->'date','skill',l->'skill','objectiveId',l->'objectiveId','minutes',null,
      'exerciseId',l->'exerciseId','work','','success','','feedback','','feeling','','question','',
      'goal',case when btrim(l->>'goal')<>'' then 'goal-'||(l->>'id') else '' end,
      'difficulty',case when btrim(l->>'difficulty')<>'' then 'difficulty-'||(l->>'id') else '' end,
      'followUp',case when l#>>'{followUp,id}' is not null then jsonb_build_object(
       'id',l#>'{followUp,id}','skill',l#>'{followUp,skill}','objectiveId',l#>'{followUp,objectiveId}',
       'result',l#>'{followUp,result}','text','') end)) from jsonb_array_elements(p.data->'lessons') l),'[]')
  ),
  'completed',coalesce((select jsonb_agg(jsonb_build_object('lessonId',g.lesson,'at',g.confirmed_at))
    from paco_push.goals g where g.student=p_user and g.confirmed_at>p_now-interval '48 hours'),'[]'),
  'attempts',coalesce((select jsonb_agg(q) from (select id,exercise_id,version,created_at,correct,choice
    from public.exercise_attempts where user_id=p_user order by created_at desc limit 150) q),'[]'),
  'exerciseCount',(select count(*) from public.quotas where user_id=p_user and feature='exercise'
    and created_at>=date_trunc('day',p_now,'Europe/Paris') and (success or (success is null and created_at>p_now-interval '10 min'))),
  'minuteCount',(select count(*) from public.quotas where user_id=p_user and feature='exercise' and created_at>p_now-interval '1 minute'),
  'excluded',coalesce((select jsonb_agg(event) from paco_push.deliveries where student=p_user and state in ('unknown','accepted','sending','failed')),'[]')
 ) from paco_push.preferences s join public.profiles p on p.user_id=s.student where s.student=p_user
$$;
