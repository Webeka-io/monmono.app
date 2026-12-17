-- Keep the existing quotas table (including failed and legacy usage).
-- Financial records are independent of this user-deletable learning ledger.
create table billing_private.quota_operations (
  id uuid primary key references public.quotas(id) on delete cascade,
  version text not null default 'launch-2',
  mode text not null check(mode in ('test','live')),
  tier text not null check(tier in ('free','trial','pilot','premium')),
  fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
  day_cap int, month_cap int, lifetime_cap int,
  window_start timestamptz not null, window_end timestamptz not null,
  check(window_start<window_end)
);
alter table billing_private.quota_operations enable row level security;
revoke all on billing_private.quota_operations from public,anon,authenticated,service_role;
create index quota_operations_period on billing_private.quota_operations(mode,window_start,tier);
create index quotas_key_history on public.quotas(user_id,feature,request_id)
  where request_id is not null;

-- Always shift from the original UTC anchor. Adding a month to the PREVIOUS
-- boundary would permanently move a 31 January subscription to the 28th.
create function billing_private.anniversary(
  anchor_at timestamptz, paid_start timestamptz, paid_end timestamptz, observed timestamptz
) returns tstzrange language plpgsql immutable strict set search_path='' as $$
declare
  a timestamp:=anchor_at at time zone 'UTC'; t timestamp:=observed at time zone 'UTC';
  n int:=(extract(year from t)-extract(year from a))*12+extract(month from t)-extract(month from a);
begin
  if observed<paid_start or observed>=paid_end or observed<anchor_at then return null; end if;
  if a+make_interval(months=>n)>t then n=n-1; end if;
  return tstzrange(greatest(paid_start,(a+make_interval(months=>n)) at time zone 'UTC'),
                   least(paid_end,(a+make_interval(months=>n+1)) at time zone 'UTC'),'[)');
end $$;

create function billing_private.quota_balance(cap int, taken int, ends timestamptz)
returns jsonb language sql immutable set search_path='' as $$
 select case when cap is not null then jsonb_build_object(
   'limit',cap,'used',taken,'remaining',greatest(0,cap-taken),'resetAt',ends) end
$$;

-- fixture_time is only available to database-owner tests, never to the API.
create function billing_private.quota_engine(uid uuid,args jsonb,fixture_time timestamptz)
returns jsonb language plpgsql set search_path='' as $$
declare
  act text:=args->>'action'; scope text:=args->>'mode'; requested text:=args->>'resource';
  token uuid:=(args->>'requestId')::uuid; fp text:=args->>'fingerprint';
  stamp timestamptz; signup timestamptz; paris date; day_start timestamptz; day_end timestamptz;
  window_from timestamptz; window_to timestamptz; period tstzrange;
  rights public.entitlements; tier_name text:='free'; plan_name text;
  resource text; kind text; spec jsonb; limits jsonb; result jsonb:='{}'; balance jsonb;
  daily int; monthly int; lifetime int; rate int;
  used_day int; used_month int; used_total int; attempts int; retry_at timestamptz;
  left_now int; resets timestamptz; enabled boolean; reservation uuid; seen text;
begin
  if scope is null or scope not in ('test','live') or act is null or act not in ('read','reserve','period')
    or uid is null then raise exception 'quota_input'; end if;
  if act='reserve' then
    if requested is null or requested not in ('chat','analysis','transcribe') or token is null
       or fp is null or fp !~ '^[0-9a-f]{64}$' then raise exception 'quota_input'; end if;
    kind=case when requested='transcribe' then 'audio' else requested end;
    -- Serialize with the historical V1 RPCs and the other V2 workers.
    perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||kind,0));
    select * into rights from public.entitlements where user_id=uid for share;
  else
    select * into rights from public.entitlements where user_id=uid;
  end if;
  stamp=coalesce(fixture_time,clock_timestamp());
  paris=(stamp at time zone 'Europe/Paris')::date;
  day_start=paris::timestamp at time zone 'Europe/Paris';
  day_end=(paris+1)::timestamp at time zone 'Europe/Paris';
  window_from=date_trunc('month',paris::timestamp) at time zone 'Europe/Paris';
  window_to=(date_trunc('month',paris::timestamp)+interval '1 month') at time zone 'Europe/Paris';

  -- Un accès historique de work est uniquement un contrat de test actif.
  -- Appliquer son échéance en mémoire, sans créer ni modifier une facture.
  if scope='test' and rights.stripe_mode='test' and rights.status='active'
     and rights.paid_until is null and rights.paid_from is null and rights.invoice_id is null
     and (args->>'legacyBilling')::boolean is true then
    rights.paid_until=rights.current_period_end;
  end if;
  if rights.stripe_mode=scope and rights.status in ('active','past_due','unpaid')
     and (rights.paid_from is null or rights.paid_from<=stamp) and rights.paid_until>stamp then
    tier_name='premium';
    if rights.paid_from is not null then
      period=billing_private.anniversary(coalesce(rights.billing_anchor,rights.paid_from),
        rights.paid_from,rights.paid_until,stamp);
      if period is null or isempty(period) then raise exception 'invalid_anchor'; end if;
      window_from=lower(period); window_to=upper(period);
    else
      -- Historical grants have no verified first day. They keep their
      -- remaining access, capped at the earlier of expiry and month end.
      window_to=least(window_to,rights.paid_until);
    end if;
  elsif rights.pilot and (args->>'pilot')::boolean then
    tier_name='pilot';
  elsif rights.status is null and rights.paid_until is null and args->>'trialStart' is not null then
    select created_at into signup from auth.users where id=uid and email_confirmed_at<=stamp
      and email is not null and not coalesce(is_anonymous,false);
    if signup>=(args->>'trialStart')::timestamptz and signup<=stamp and stamp<signup+interval '168 hours' then
      tier_name='trial'; window_from=signup; window_to=signup+interval '168 hours';
    end if;
  end if;
  -- A monthly anniversary in the afternoon does not reset a Paris day.
  -- Recompute all rights earlier only if this grant is expiring.
  if tier_name='premium' then day_end=least(day_end,rights.paid_until);
  elsif tier_name='trial' then day_end=least(day_end,window_to); end if;
  plan_name=case when tier_name='trial' then 'premium' else tier_name end;
  if act='period' then
    return jsonb_build_object('tier',tier_name,'start',window_from,'end',window_to);
  end if;
  if plan_name is distinct from args->>'plan' then return jsonb_build_object('error','refresh'); end if;
  limits=args->'rules'; rate=(limits->>'perMinute')::int;
  result=jsonb_build_object('version','launch-2','plan',plan_name);
  foreach resource in array array['chat','analysis','transcribe'] loop
    if act='reserve' and requested<>resource then continue; end if;
    kind=case when resource='transcribe' then 'audio' else resource end;
    spec=limits->resource;
    daily=(spec->>'day')::int; monthly=(spec->>'month')::int; lifetime=(spec->>'lifetime')::int;
    enabled=coalesce(rate between 1 and 60 and case
      when resource='chat' or (resource='transcribe' and tier_name<>'free') then daily between 1 and 10000 and monthly between 1 and 10000
      when resource='analysis' then monthly between 1 and 10000
      else lifetime=1 end,false);
    if act='reserve' then
      select op.fingerprint into seen from public.quotas q
        left join billing_private.quota_operations op using(id)
        where q.user_id=uid and q.feature=kind and q.request_id=token limit 1;
      -- A released or orphaned reservation may have reached a provider.
      -- The same identifier is never transmitted a second time.
      if found then
        return jsonb_build_object('error',case when seen is not null and seen<>fp then 'mismatch' else 'duplicate' end);
      end if;
    end if;

    -- V1 rows have no reliable tier. Preserve history and enforce their
    -- rolling rate, but never silently turn V1 dictation into a lifetime debit.
    select count(*) filter(where q.created_at>=day_start),
           count(*) filter(where q.created_at>=window_from),
           count(*) into used_day,used_month,used_total
      from public.quotas q join billing_private.quota_operations op using(id)
      where q.user_id=uid and q.feature=kind and op.tier=tier_name and op.mode=scope
        and (lifetime is not null or q.created_at>=least(day_start,window_from))
        and (q.success or (q.success is null and q.created_at>stamp-interval '10 minutes'));
    left_now=case when enabled then greatest(0,least(daily-used_day,monthly-used_month,lifetime-used_total)) else 0 end;
    resets=case when lifetime is not null then null
      when daily<=used_day and monthly<=used_month then greatest(day_end,window_to)
      when monthly<=used_month then window_to
      when daily-used_day<=monthly-used_month then day_end
      else window_to end;
    balance=jsonb_build_object('enabled',enabled,'remaining',left_now,'resetAt',resets,
      'day',billing_private.quota_balance(daily,used_day,day_end),
      'month',billing_private.quota_balance(monthly,used_month,window_to),
      'lifetime',billing_private.quota_balance(lifetime,used_total,null),
      'warning',enabled and coalesce(used_day*5>=daily*4 or used_month*5>=monthly*4 or used_total*5>=lifetime*4,false));
    if act='read' then
      result=result||jsonb_build_object(resource,balance);
      continue;
    end if;
    if not enabled then return jsonb_build_object('error','disabled','balance',balance); end if;
    if left_now<1 then
      return jsonb_build_object('error','quota','balance',balance,
        'retry',case when resets is not null then greatest(1,ceil(extract(epoch from resets-stamp))) end);
    end if;
    select count(*),min(created_at)+interval '1 minute' into attempts,retry_at from public.quotas
      where user_id=uid and feature=kind and created_at>stamp-interval '1 minute';
    if attempts>=rate then
      return jsonb_build_object('error','rate_limit','balance',balance,
        'retry',greatest(1,ceil(extract(epoch from retry_at-stamp))));
    end if;
    insert into public.quotas (user_id,feature,request_id,created_at)
      values(uid,kind,token,stamp) returning id into reservation;
    insert into billing_private.quota_operations (id,mode,tier,fingerprint,day_cap,month_cap,lifetime_cap,window_start,window_end)
      values(reservation,scope,tier_name,fp,daily,monthly,lifetime,window_from,window_to);
    return jsonb_build_object('id',reservation,'tier',tier_name,'plan',plan_name);
  end loop;
  return result;
end $$;

create function public.quota_v2(p_user uuid,p_input jsonb)
returns jsonb language sql security definer set search_path='' as $$
 select billing_private.quota_engine(p_user,p_input,null)
$$;

create function public.finish_quota_v2(p_id uuid,p_success boolean,p_duration_ms int,p_units int)
returns boolean language plpgsql security definer set search_path='' as $$
declare stored boolean;
begin
 if p_success is null then return false; end if;
 update public.quotas q set success=p_success,duration_ms=p_duration_ms,units=p_units
   where q.id=p_id and q.success is null and (not p_success or q.created_at>clock_timestamp()-interval '10 minutes')
     and exists(select from billing_private.quota_operations op where op.id=q.id);
 select success into stored from public.quotas where id=p_id;
 return coalesce(stored=p_success,false);
end $$;

revoke all on function billing_private.quota_engine(uuid,jsonb,timestamptz),
 billing_private.anniversary(timestamptz,timestamptz,timestamptz,timestamptz),
 billing_private.quota_balance(int,int,timestamptz), public.quota_v2(uuid,jsonb),
 public.finish_quota_v2(uuid,boolean,int,int) from public,anon,authenticated,service_role;
grant execute on function public.quota_v2(uuid,jsonb), public.finish_quota_v2(uuid,boolean,int,int) to service_role;

-- Pilots have a separate, non-paying monthly envelope. Carry their former
-- lifetime balance into the launch month; prior calls remain linked by id.
alter table paco_voice.credits drop constraint credits_check,
 add constraint voice_credit_scope check(
   (tier='free' and since is null and until_at is null)
   or (tier in ('pilot','premium') and since is not null and until_at is not null and since<until_at)
 ) not valid;
update paco_voice.credits set
 since=date_trunc('month',now(),'Europe/Paris'),
 until_at=(date_trunc('month',now() at time zone 'Europe/Paris')+interval '1 month') at time zone 'Europe/Paris'
 where tier='pilot' and since is null;
alter table paco_voice.credits validate constraint voice_credit_scope;

-- Keep the voice lock, clock, settlement, incident checks and admin logic
-- from 20261216000700_voice. Only pilot rollover and hard cutoffs change.
create or replace function paco_voice.run(uid uuid,act text,args jsonb,fixture_time timestamptz,simulator boolean)
returns jsonb language plpgsql set search_path='' as $$
declare
 t timestamptz; d date; m date; next_day timestamptz; boundary timestamptz;
 ctrl paco_voice.control; c paco_voice.calls; grant_row paco_voice.credits;
 monthly bigint:=(args#>>'{budget,monthly}')::bigint; daily bigint:=(args#>>'{budget,daily}')::bigint;
 setup bigint:=(args#>>'{budget,base}')::bigint; rate bigint:=(args#>>'{budget,perSecond}')::bigint;
 valid_price boolean; month_total bigint; day_total bigint; booked bigint;
 plan_name text:=args#>>'{credit,plan}'; allowance integer:=(args#>>'{credit,limit}')::integer;
 first_at timestamptz:=(args#>>'{credit,start}')::timestamptz;
 last_at timestamptz:=(args#>>'{credit,end}')::timestamptz;
 enabled_now boolean; active_id uuid; token uuid; outcome text; reply jsonb:='{}';
 consumed integer; remaining integer; duration integer; affordable boolean;
begin
 perform 1 from auth.users where id=uid for key share;
 if not found then raise exception 'invalid_voice_user'; end if;
 if act in ('dashboard','stop','resume') then
   perform 1 from studio.studio_members where user_id=uid and role='admin' for share;
   if not found then raise exception 'voice_admin_required'; end if;
 end if;
 select * into strict ctrl from paco_voice.control for update;
 t=coalesce(fixture_time,clock_timestamp());
 d=(t at time zone 'Europe/Paris')::date;
 m=date_trunc('month',d::timestamp)::date;
 next_day=(d+1)::timestamp at time zone 'Europe/Paris';
 valid_price=coalesce(monthly between 1 and 9999999990000 and (daily is null or daily between 1 and 9999999990000)
   and setup between 0 and 999999999 and rate between 1 and 999999999,false);

 perform paco_voice.close_calls(null,null,t,true);
 if ctrl.cleaned is null or ctrl.cleaned<d then
   delete from paco_voice.calls where settled<t-interval '30 days';
   delete from paco_voice.credits g where g.until_at<t-interval '90 days'
       and not exists(select from paco_voice.calls where credit=g.id and state<>'settled');
   delete from paco_voice.audit where happened<t-interval '90 days';
   delete from paco_voice.alerts where stamp<m-interval '13 months';
   delete from paco_voice.days x where stamp<m-interval '13 months'
     and reserved=0 and not exists(select from paco_voice.calls where stamp=x.stamp);
   update paco_voice.control set cleaned=d where singleton;
 end if;
 if act='export' then
   return jsonb_build_object(
    'consent',coalesce((select enabled from paco_voice.consents where student=uid),false),
    'consentAt',(select changed from paco_voice.consents where student=uid),
    'usage',coalesce((select jsonb_agg(jsonb_build_object('plan',tier,'start',since,'end',until_at,'seconds',used)
      order by since nulls first) from paco_voice.credits where student=uid),'[]'));
 end if;

 select coalesce(sum(confirmed+reserved),0),coalesce(sum(confirmed+reserved) filter(where stamp=d),0)
 into month_total,day_total from paco_voice.days where stamp between m and d;
 if act in ('dashboard','stop','resume') then
   if act='stop' then
     update paco_voice.control set stopped=true where singleton returning * into ctrl;
     perform paco_voice.close_calls(null,null,t,false);
     insert into paco_voice.audit values(uid,t,act);
   elsif act='resume' and (not ctrl.incident or
      (valid_price and month_total<=monthly and (daily is null or day_total<=daily)
       and not exists(select from paco_voice.calls where state='unknown'))) then
     update paco_voice.control set stopped=false,incident=false where singleton returning * into ctrl;
     insert into paco_voice.audit values(uid,t,act);
   end if;
   perform paco_voice.monitor(d,monthly,daily);
   return (select jsonb_build_object(
    'monthly',coalesce(monthly,0),'daily',daily,'confirmed',coalesce(sum(confirmed),0),'reserved',coalesce(sum(reserved),0),
    'available',greatest(0,monthly-coalesce(sum(confirmed+reserved),0)),
    'dayConfirmed',coalesce(sum(confirmed) filter(where stamp=d),0),'dayReserved',coalesce(sum(reserved) filter(where stamp=d),0),
    'estimated',coalesce((select sum(least(held,base+q.rate*greatest(0,ceil(extract(epoch from least(t,deadline)-connected))::bigint)))
      from paco_voice.calls q where state='connected' and stamp between m and d),0),
    'seconds',jsonb_build_object('free',coalesce(sum(free),0),'premium',coalesce(sum(premium),0),'pilot',coalesce(sum(pilot),0)),
    'alerts',coalesce((select jsonb_agg(threshold order by threshold) from paco_voice.alerts where stamp=m and period='month'),'[]'),
    'dayAlerts',coalesce((select jsonb_agg(threshold order by threshold) from paco_voice.alerts where stamp=d and period='day'),'[]'),
    'stopped',ctrl.stopped,'incident',ctrl.incident,'failures',coalesce(sum(failures),0),
    'pending',(select count(*) from paco_voice.calls where state='unknown')
   ) from paco_voice.days where stamp between m and d);
 end if;

 if act='consent' then
   insert into paco_voice.consents values(uid,(args#>>'{request,enabled}')::boolean,t)
   on conflict(student) do update set enabled=excluded.enabled,changed=t
     where paco_voice.consents.enabled is distinct from excluded.enabled;
   if (args#>>'{request,enabled}')::boolean=false then
     perform paco_voice.close_calls(uid,null,t,false);
   end if;
 end if;
 enabled_now=exists(select from paco_voice.consents where student=uid and enabled);
 select * into c from paco_voice.calls where student=uid and state<>'settled';
 active_id=c.id;
 if act in ('connect','heartbeat','finish') then
   token=(args#>>'{request,id}')::uuid;
   if active_id is null or token is distinct from active_id then
     if exists(select from paco_voice.calls where student=uid and id=token and state='settled') then
       if act<>'finish' then outcome='ended'; end if;
     else outcome='missing'; end if;
   elsif act='finish' then perform paco_voice.close_calls(uid,token,t,false);
   elsif not enabled_now or ctrl.stopped or not valid_price or c.state='unknown'
     or c.tier is distinct from plan_name or allowance is null or allowance<1
     or c.deadline<=t or setup>c.base or rate>c.rate or (c.tier='premium' and
        (first_at is null or last_at is null or t<first_at or t>=last_at)) then
     perform paco_voice.close_calls(uid,token,t,false);
     outcome='ended';
   elsif act='connect' and c.state='reserved' then
     update paco_voice.calls set state='connected',connected=t,
       deadline=least(c.deadline,t+make_interval(secs=>c.seconds)),
       heartbeat=least(c.deadline,t+make_interval(secs=>c.seconds),t+interval '20 seconds')
       where id=token;
   elsif c.state='connected' then
     update paco_voice.calls set heartbeat=least(c.deadline,t+interval '20 seconds') where id=token;
   else outcome='missing';
   end if;
   select * into c from paco_voice.calls where student=uid and state<>'settled';
   active_id=c.id;
 end if;

 -- Credits are independent of Paris civil months. Ignore duplicate renewal
 -- notifications and share a single balance across overlapping paid periods.
 if plan_name is null or plan_name not in ('free','pilot','premium') or allowance is null or allowance not between 0 and (case when plan_name='free' then 120 else 1200 end)
    or (plan_name='premium' and (first_at is null or last_at is null or t<first_at or t>=last_at
       or last_at-first_at>interval '32 days')) then
    allowance=0;
    if act='reserve' then outcome='forbidden'; end if;
 else
   if plan_name='pilot' then
     first_at=m::timestamp at time zone 'Europe/Paris';
     last_at=(m::timestamp+interval '1 month') at time zone 'Europe/Paris';
   elsif plan_name='free' then first_at=null; last_at=null; end if;
   select * into grant_row from paco_voice.credits where student=uid and tier=plan_name
      and ((since is null and plan_name='free') or (since<last_at and until_at>first_at)) order by since limit 1 for update;
 end if;
 boundary=least(next_day,last_at);
 consumed=coalesce(grant_row.used,0);
 if c.state='connected' and c.credit=grant_row.id then
   consumed=consumed+greatest(0,least(c.seconds,ceil(extract(epoch from t-c.connected))::int));
 end if;
 remaining=greatest(0,allowance-consumed);
 duration=greatest(0,least(remaining,floor(extract(epoch from boundary-t))::int));
 -- If a student has exhausted their credit, still distinguish a platform
 -- outage from a personal limit. No zero-second reservation is allowed.
 booked=setup+rate*greatest(1,duration);
 affordable=coalesce(valid_price and not ctrl.stopped and (duration>0 or remaining=0) and month_total+booked<=monthly
   and (daily is null or day_total+booked<=daily),false);
 if act='reserve' and outcome is null then
   token=(args#>>'{request,key}')::uuid;
   if token is null then outcome='missing';
   elsif exists(select from paco_voice.calls where student=uid and request_id=token) then outcome='replay';
   elsif active_id is not null then outcome='busy';
   elsif not enabled_now then outcome='consent';
   elsif not affordable then outcome='budget';
   elsif remaining=0 then outcome='quota';
   elsif (select count(*) from paco_voice.calls where student=uid and created>t-interval '1 minute')>=5 then outcome='rate';
   else
     if grant_row.id is null then
       insert into paco_voice.credits(student,tier,since,until_at) values(uid,plan_name,first_at,last_at) returning * into grant_row;
     elsif last_at>grant_row.until_at then
       update paco_voice.credits set until_at=last_at where id=grant_row.id;
     end if;
     insert into paco_voice.days(stamp,reserved) values(d,booked)
       on conflict(stamp) do update set reserved=paco_voice.days.reserved+excluded.reserved;
     insert into paco_voice.calls(student,credit,tier,stamp,request_id,simulated,created,seconds,held,base,rate,deadline,heartbeat)
      values(uid,grant_row.id,plan_name,d,token,simulator,t,duration,booked,setup,rate,boundary,least(t+interval '30 seconds',boundary))
      returning * into c;
     active_id=c.id;
     perform paco_voice.monitor(d,monthly,daily);
   end if;
 end if;

 if outcome is not null then reply=jsonb_build_object('error',outcome); end if;
 if act in ('reserve','connect','heartbeat','finish') and outcome is null then
   select * into c from paco_voice.calls where student=uid and id=case when act='reserve' then active_id else token end;
   if found then
     reply=reply||jsonb_build_object('session',jsonb_build_object('id',c.id,'seconds',c.seconds,
       'connected',c.state='connected','ended',c.state in ('settled','unknown'),
       'expiresAt',case when c.connected is null then c.heartbeat else c.deadline end));
   end if;
 end if;
 return reply||jsonb_build_object('remaining',remaining,'used',consumed,'consent',enabled_now,'active',active_id,
   'available',affordable,'maxSeconds',duration);
end $$;
