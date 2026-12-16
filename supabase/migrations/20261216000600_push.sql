-- Not exposed to PostgREST. The only entry points are typed, service-only RPCs.
create schema paco_push;
revoke all on schema paco_push from public,anon,authenticated,service_role;

create table paco_push.preferences(
  student uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  topics text[] not null default '{lesson,exam}' check(topics <@ '{exam,lesson,progress,video,return,daily}'::text[]),
  local_time time not null default '19:00' check(local_time between '08:00' and '20:30' and extract(minute from local_time)::int%15=0 and extract(second from local_time)=0),
  timezone text not null default 'Europe/Paris',
  detailed boolean not null default false,
  chosen_at timestamptz, activated_at timestamptz,
  device text, next_at timestamptz, activity timestamptz,
  offer_at timestamptz, denied boolean not null default false,
  revision bigint not null default 0,
  check(not enabled or (device is not null and cardinality(topics)>0 and activity is not null and next_at is not null))
);
create index push_due on paco_push.preferences(next_at) where enabled;
create table paco_push.devices(
  installation text primary key check(installation ~ '^[0-9a-f]{64}$'),
  student uuid not null references auth.users(id) on delete cascade,
  endpoint_hash text check(endpoint_hash ~ '^[0-9a-f]{64}$'),
  encrypted text, key_id text not null,
  created_at timestamptz not null default now(), confirmed_at timestamptz not null default now(),
  revoked_at timestamptz, expires_at timestamptz,
  check((revoked_at is null)=(encrypted is not null and endpoint_hash is not null))
);
create unique index push_endpoint on paco_push.devices(endpoint_hash) where revoked_at is null;
create index push_owner on paco_push.devices(student);
create table paco_push.goals(
  student uuid references auth.users(id) on delete cascade,
  lesson uuid, confirmed_at timestamptz not null default now(), primary key(student,lesson)
);
create table paco_push.deliveries(
  id uuid primary key default gen_random_uuid(),
  student uuid not null references auth.users(id) on delete cascade,
  installation text not null, revision bigint not null,
  category text not null check(category in ('exam','lesson','progress','video','return','daily','test')),
  event text not null check(length(event) between 1 and 200), local_day date not null,
  state text not null default 'reserved' check(state in ('reserved','sending','retry','accepted','failed','unknown','cancelled')),
  attempts smallint not null default 0 check(attempts between 0 and 3),
  reserved_at timestamptz not null, expires_at timestamptz not null,
  lease uuid not null default gen_random_uuid(), lease_until timestamptz not null,
  error_code text check(error_code ~ '^[a-z0-9_]{1,32}$')
);
create unique index push_one_day on paco_push.deliveries(student,local_day) where category<>'test' and state<>'cancelled';
create unique index push_one_event on paco_push.deliveries(student,event) where category<>'test' and state<>'cancelled';
create index push_recent on paco_push.deliveries(student,reserved_at desc);
create index push_leases on paco_push.deliveries(lease_until) where state in ('reserved','sending','retry');
-- Keep only a non-reversible event digest beyond the 30 day operational log.
create table paco_push.processed(
  student uuid references auth.users(id) on delete cascade, digest bytea, primary key(student,digest)
);
create table paco_push.rates(
  student uuid primary key references auth.users(id) on delete cascade, stamp timestamptz not null,hits integer not null
);
create table paco_push.health(
  singleton boolean primary key default true check(singleton),checked_at timestamptz not null,mode text not null,counters jsonb not null
);

do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='paco_push' loop
   execute format('alter table paco_push.%I enable row level security',t);
   execute format('revoke all on paco_push.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

create function paco_push.revoke_device(d text) returns void language plpgsql set search_path='' as $$
begin
 update paco_push.preferences set enabled=false,device=null,next_at=null,revision=revision+1 where device=d;
 update paco_push.deliveries set state='cancelled' where installation=d and state in ('reserved','retry');
 update paco_push.devices set encrypted=null,endpoint_hash=null,revoked_at=now() where installation=d and revoked_at is null;
end $$;

-- Primary device changes only on explicit enable. Opening a page never promotes it.
create function public.push_preferences(p_user uuid,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 d text := p_input->>'device';
 s paco_push.preferences;
 other paco_push.devices;
 v text; stamp timestamptz:=now(); hits integer;
 options jsonb:=p_input->'settings';
begin
 if p_action='activity' then
   update paco_push.preferences set activity=stamp where student=p_user and enabled;
   if found and p_input->>'lesson' is not null then
     insert into paco_push.goals(student,lesson) values(p_user,(p_input->>'lesson')::uuid) on conflict do nothing;
   end if;
   return null;
 end if;
 insert into paco_push.preferences(student) values(p_user) on conflict do nothing;
 select * into s from paco_push.preferences where student=p_user for update;
 if p_action='offer' then
   if s.enabled or s.denied or s.offer_at>stamp then return 'false'; end if;
   update paco_push.preferences set offer_at='infinity' where student=p_user;
   return 'true';
 end if;
 if p_action not in ('logout','export','disable','disable-all') then
   insert into paco_push.rates as r values(p_user,date_trunc('minute',stamp),1)
     on conflict(student) do update set stamp=excluded.stamp,hits=case when r.stamp=excluded.stamp then r.hits+1 else 1 end
     returning r.hits into hits;
   if hits>60 then return '{"error":"rate"}'; end if;
 end if;
 select * into other from paco_push.devices where installation=d and revoked_at is null;
 if found and other.student<>p_user then
    -- A shared browser changed accounts. Its old subscription must be
    -- destroyed before a fresh, explicit enrollment for another student.
    perform paco_push.revoke_device(d);
    if p_action='enable' then return '{"error":"renew"}'; end if;
 elsif found and (other.expires_at<=stamp or (p_action='reconcile' and (
      p_input->>'endpoint' is distinct from other.endpoint_hash or
      (p_input->>'key' is not null and p_input->>'key'<>other.key_id)))) then
    perform paco_push.revoke_device(d);
 elsif found and p_action='reconcile' then
    update paco_push.devices set confirmed_at=stamp where installation=d;
 end if;
 if p_action in ('disable','denied','logout') then
   perform paco_push.revoke_device(d);
 elsif p_action='disable-all' then
   for v in select installation from paco_push.devices where student=p_user and revoked_at is null loop
     perform paco_push.revoke_device(v);
   end loop;
 elsif p_action='defer' then
   update paco_push.preferences set offer_at=stamp+interval '14 days' where student=p_user;
 elsif p_action in ('enable','save') then
   if not exists(select from pg_timezone_names where name=options->>'timezone') or jsonb_array_length(options->'topics')=0 then
     return '{"error":"settings"}';
   end if;
   if p_action='enable' then
     if exists(select from paco_push.devices where installation=d and student<>p_user)
       or exists(select from paco_push.devices where endpoint_hash=p_input->>'endpoint' and installation<>d)
     then return '{"error":"renew"}'; end if;
     insert into paco_push.devices(installation,student,endpoint_hash,encrypted,key_id,expires_at)
       values(d,p_user,p_input->>'endpoint',p_input->>'encrypted',p_input->>'key',(p_input->>'expires')::timestamptz)
       on conflict(installation) do update set encrypted=excluded.encrypted,key_id=excluded.key_id,
         endpoint_hash=excluded.endpoint_hash,expires_at=excluded.expires_at,confirmed_at=stamp,revoked_at=null
       where devices.student=p_user;
     if not found then return '{"error":"renew"}'; end if;
     update paco_push.preferences set device=d,enabled=true,denied=false,offer_at='infinity',
       activated_at=case when enabled then activated_at else stamp end,
       activity=case when enabled then activity else stamp end,next_at=stamp where student=p_user;
   end if;
   update paco_push.preferences set topics=array(select jsonb_array_elements_text(options->'topics')),
     timezone=options->>'timezone',local_time=(options->>'time')::time,detailed=(options->>'detailed')::boolean,
     revision=revision+1,chosen_at=stamp,next_at=case when enabled then stamp end where student=p_user;
   update paco_push.deliveries set state='cancelled' where student=p_user and state in ('reserved','retry');
 end if;
 if p_action='denied' or (p_action='reconcile' and p_input->>'permission'='denied') then
   update paco_push.preferences set denied=true where student=p_user;
 end if;
 select * into s from paco_push.preferences where student=p_user;
 return jsonb_build_object(
   'settings',jsonb_build_object('timezone',s.timezone,'time',to_char(s.local_time,'HH24:MI'),'detailed',s.detailed,'topics',s.topics),
   'active',exists(select from paco_push.devices where student=p_user and installation=d and revoked_at is null),
   'primary',case when not s.enabled then null when s.device=d then 'here' else 'elsewhere' end,
   'chosenAt',s.chosen_at,'denied',s.denied,'deferUntil',case when isfinite(s.offer_at) then s.offer_at end
 );
end $$;

-- No message text, names, stories or notes cross this boundary. The canonical
-- rule engine only needs flags for nonempty goals/difficulties and stable IDs.
create function public.push_facts(p_user uuid,p_now timestamptz)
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
      'objectiveId',n->'objectiveId','origin',n->'origin','text',case when btrim(n->>'text')<>'' then '1' else '' end)) ||
      jsonb_build_object('skill',n->'skill')) from jsonb_array_elements(p.data->'notes') n),'[]'),
    'lessons',coalesce((select jsonb_agg(jsonb_build_object(
      'id',l->'id','date',l->'date','skill',l->'skill','objectiveId',l->'objectiveId','minutes',null,
      'exerciseId',l->'exerciseId','work','','success','','feedback','','feeling','','question','',
      'goal',case when btrim(l->>'goal')<>'' then '1' else '' end,
      'difficulty',case when btrim(l->>'difficulty')<>'' then '1' else '' end,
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

-- Small, indexed batches only during a student's chosen half-hour. Taking a
-- batch does not authorize an outbound request. Dry runs never touch leases.
create function public.push_due(p_now timestamptz,p_dry boolean,p_allow uuid[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ids uuid[];
begin
 if not p_dry then
   update paco_push.deliveries set state='unknown',error_code='lease_lost' where state='sending' and lease_until<=p_now;
   update paco_push.deliveries set state='failed',error_code='expired' where state in ('reserved','retry') and expires_at<=p_now;
   delete from paco_push.deliveries where reserved_at<p_now-interval '30 days';
   delete from paco_push.goals where confirmed_at<p_now-interval '48 hours';
   delete from paco_push.devices where revoked_at<p_now-interval '30 days';
 end if;
 select array(select s.student from paco_push.preferences s where enabled and next_at<=p_now
   and (p_allow is null or student=any(p_allow))
   and (p_now at time zone s.timezone)::time>=s.local_time
   and (p_now at time zone s.timezone)::time<s.local_time+interval '30 minutes'
   order by next_at limit 40 for update skip locked) into ids;
 if not p_dry then
   update paco_push.preferences set next_at=p_now+interval '14 minutes' where student=any(ids);
 end if;
 return to_jsonb(ids);
end $$;

-- Distinct phases allow recovery up to the exact point of handoff. A sending
-- lease is never reclaimed, since acceptance may then have become ambiguous.
create function public.push_delivery(p_user uuid,p_action text,p_input jsonb,p_now timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s paco_push.preferences; d paco_push.deliveries; dev paco_push.devices;
 v_day date; kind text:=p_input->>'category'; inst text; is_test boolean:=kind='test';
 retry_at timestamptz; final text;
begin
 if p_action='click' then
   return (select jsonb_build_object('category',category,'event',event) from paco_push.deliveries
     where student=p_user and id=(p_input->>'id')::uuid and state in ('accepted','unknown','sending'));
 end if;
 select * into s from paco_push.preferences where student=p_user for update;
 if not found then return null; end if;
 if p_action='finish' then
   select * into d from paco_push.deliveries where student=p_user and lease=(p_input->>'lease')::uuid and state='sending' for update;
   if not found then return null; end if;
   final=p_input->>'state';
   retry_at=(p_input->>'retryAt')::timestamptz;
   if final='retry' and (d.attempts>=3 or d.category='test' or retry_at>=d.expires_at or retry_at is null or s.revision<>d.revision) then final='failed'; end if;
   update paco_push.deliveries set state=final,error_code=p_input->>'error',lease_until=coalesce(retry_at,p_now) where id=d.id;
   if final='retry' then
     update paco_push.preferences set next_at=retry_at where student=p_user;
   elsif final in ('unknown','accepted') and d.category<>'test' then
     insert into paco_push.processed values(p_user,sha256(convert_to(d.event,'UTF8'))) on conflict do nothing;
   end if;
   if p_input->>'error' in ('gone','auth','rotation') and exists(
     select from paco_push.devices where installation=d.installation and student=p_user and confirmed_at<=d.reserved_at
   ) then perform paco_push.revoke_device(d.installation); end if;
   return to_jsonb(final);
 end if;
 if p_action='cancel' then
   update paco_push.deliveries set state='cancelled' where student=p_user and lease=(p_input->>'lease')::uuid and state='reserved';
   return null;
 end if;
 if p_action not in ('reserve','start') then return null; end if;
 inst=case when is_test then p_input->>'device' else s.device end;
 select * into dev from paco_push.devices where installation=inst and student=p_user and revoked_at is null;
 if not found then return null; end if;
 if dev.expires_at<=p_now or dev.key_id<>p_input->>'key' then
    perform paco_push.revoke_device(inst); return null;
 end if;
 v_day=(p_now at time zone s.timezone)::date;
 if not is_test and (
    not s.enabled or not kind=any(s.topics) or s.revision<>(p_input->>'revision')::bigint
    or s.activity is distinct from (p_input->>'lastActivity')::timestamptz
    or (select revision from public.profiles where user_id=p_user) is distinct from (p_input->>'profileRevision')::int
    or v_day<>(p_input->>'day')::date
    or (p_now at time zone s.timezone)::time<s.local_time
    or (p_now at time zone s.timezone)::time>=s.local_time+interval '30 minutes'
    or exists(select from paco_push.processed where student=p_user and digest=sha256(convert_to(p_input->>'event','UTF8')))
 ) then return null; end if;
 if p_action='reserve' then
   if is_test then
      if exists(select from paco_push.deliveries where student=p_user and category='test' and reserved_at>p_now-interval '2 minutes') then return null; end if;
   else
      if exists(select from paco_push.deliveries where student=p_user and category<>'test' and state<>'cancelled'
          and (local_day=v_day or reserved_at>p_now-interval '20 hours')
          and event<>p_input->>'event') then return null; end if;
   end if;
   if (p_input->>'expiresAt')::timestamptz<=p_now then return null; end if;
   insert into paco_push.deliveries(student,installation,revision,category,event,local_day,reserved_at,expires_at,lease_until)
     values(p_user,inst,s.revision,kind,p_input->>'event',v_day,p_now,(p_input->>'expiresAt')::timestamptz,p_now+interval '90 seconds')
     on conflict do nothing returning * into d;
   if not found and not is_test then
     update paco_push.deliveries set lease=gen_random_uuid(),state='reserved',lease_until=p_now+interval '90 seconds'
       where student=p_user and installation=inst and revision=s.revision and event=p_input->>'event'
         and local_day=v_day and state in ('reserved','retry') and lease_until<=p_now and expires_at>p_now and attempts<3 returning * into d;
   end if;
   if d.id is null then return null; end if;
   return jsonb_build_object('id',d.id,'lease',d.lease);
 end if;
 update paco_push.deliveries set state='sending',lease_until=p_now+interval '90 seconds',attempts=attempts+1
   where student=p_user and installation=inst and lease=(p_input->>'lease')::uuid and event=p_input->>'event' and category=kind
     and revision=s.revision and state='reserved' and lease_until>p_now and expires_at>p_now and attempts<3 returning * into d;
 if not found then return null; end if;
 return jsonb_build_object('id',d.id,'device',dev.installation,'encrypted',dev.encrypted,'expiresAt',d.expires_at,'attempts',d.attempts);
end $$;

create function public.push_diagnostic(p_mode text,p_counters jsonb)
returns void language sql security definer set search_path='' as $$
 insert into paco_push.health values(true,now(),p_mode,p_counters)
 on conflict(singleton) do update set checked_at=excluded.checked_at,mode=excluded.mode,counters=excluded.counters
$$;

revoke all on function paco_push.revoke_device(text),public.push_preferences(uuid,text,jsonb),
 public.push_facts(uuid,timestamptz),public.push_due(timestamptz,boolean,uuid[]),
 public.push_delivery(uuid,text,jsonb,timestamptz),public.push_diagnostic(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.push_preferences(uuid,text,jsonb),public.push_facts(uuid,timestamptz),
 public.push_due(timestamptz,boolean,uuid[]),public.push_delivery(uuid,text,jsonb,timestamptz),
 public.push_diagnostic(text,jsonb) to service_role;
