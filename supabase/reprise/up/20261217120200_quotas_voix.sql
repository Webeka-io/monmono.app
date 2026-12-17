-- Mon Mono uniquement. Le lanceur doit inclure TOUT le fichier dans une transaction.
-- LOCK échoue en mode autocommit. Aucune commande COMMIT dans ce fichier.
-- Refuser un résultat incomplet si le rôle exécutant est filtré par RLS.
set local row_security = off;
set local lock_timeout = '2s';
set local statement_timeout = '20s';
set local search_path = pg_catalog, public;
lock table billing_private.quota_operations in access share mode;
do $guard$
begin
  if not pg_try_advisory_xact_lock(9240027, 1705) then
    raise exception 'monmono_migration_busy';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('billing_private.quota_engine(uuid,jsonb,timestamptz)'))
    is distinct from '204af0366d071075f4aa6badd455b952' then
    raise exception 'monmono_drift_quota_engine';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.paco_text_grant(uuid,int,int)'))
    is distinct from 'ecfa3b7c77b74c9b0c7c690d4d9bd975' then
    raise exception 'monmono_drift_paco_text_grant';
  end if;
end $guard$;
lock table paco_voice.credits, paco_voice.calls in access exclusive mode;
do $guard$
begin
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.billing_checkout(uuid,text,text,jsonb)'))
    is distinct from '079c376a9d06697c069e76941f0db17f' then
    raise exception 'monmono_drift_billing_checkout';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.sync_billing_state(text,text,text,int,text,jsonb)'))
    is distinct from '74d35516eb5c0eb48f3a652864a816de' then
    raise exception 'monmono_drift_sync_billing_state';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('paco_voice.run(uuid,text,jsonb,timestamptz,boolean)'))
    is distinct from 'bba73713762605fca1c60c77ae85b142' then
    raise exception 'monmono_drift_run';
  end if;
  if (select md5(pg_get_constraintdef(oid)) from pg_constraint where conrelid='paco_voice.credits'::regclass and conname='credits_check') is distinct from '0b2cb7cb535592be9081fe90b2954a1a' then
    raise exception 'monmono_voice_drift';
  end if;
  if exists(select from paco_voice.credits where tier='pilot')
    or exists(select from paco_voice.calls where state<>'settled') then
    raise exception 'monmono_keep_data';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.quota_v2(uuid,jsonb)'))
    is distinct from 'efd97ab63ac9a7de6fb6562478bd9598' then
    raise exception 'monmono_drift_quota_v2';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.finish_quota_v2(uuid,boolean,int,int)'))
    is distinct from 'ec784561e1c4bd9ff84b53a1ef9b5943' then
    raise exception 'monmono_drift_finish_quota_v2';
  end if;
end $guard$;
alter table paco_voice.credits drop constraint credits_check,
 add constraint voice_credit_scope check(
   (tier='free' and since is null and until_at is null)
   or (tier in ('pilot','premium') and since is not null and until_at is not null and since<until_at)
 ) not valid;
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
do $guard$
begin
  if not exists(select from pg_constraint where conrelid='paco_voice.credits'::regclass and conname='voice_credit_scope' and convalidated) then
    raise exception 'monmono_voice_constraint';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('paco_voice.run(uuid,text,jsonb,timestamptz,boolean)'))
    is distinct from 'b62e83a11f36040522e02b89da614e25' then
    raise exception 'monmono_drift_run';
  end if;
end $guard$;
