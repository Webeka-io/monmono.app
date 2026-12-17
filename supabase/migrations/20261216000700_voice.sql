-- Voice only. No raw audio, transcript, prompt, lesson, client duration or price.
-- The service RPC can only operate the local simulator. Settlement with external
-- evidence and the deterministic test clock are private to the database owner.
create schema paco_voice;
revoke all on schema paco_voice from public,anon,authenticated,service_role;

create table paco_voice.control(
 singleton boolean primary key default true check(singleton),
 stopped boolean not null default false, incident boolean not null default false,
 cleaned date
);
insert into paco_voice.control default values;
create table paco_voice.consents(
 student uuid primary key references auth.users on delete cascade,
 enabled boolean not null, changed timestamptz not null
);
create table paco_voice.credits(
 id uuid primary key default gen_random_uuid(),
 student uuid not null references auth.users on delete cascade,
 tier text not null check(tier in ('free','premium','pilot')),
 since timestamptz, until_at timestamptz,
 used integer not null default 0 check(used>=0),
 check(case when tier='premium' then since is not null and until_at is not null and since<until_at
       else since is null and until_at is null end),
 unique nulls not distinct(student,tier,since)
);
-- One anonymous row per Paris date. Costs are integer micro-euros, never floats.
create table paco_voice.days(
 stamp date primary key, confirmed bigint not null default 0 check(confirmed>=0),
 reserved bigint not null default 0 check(reserved>=0),
 free bigint not null default 0, premium bigint not null default 0, pilot bigint not null default 0,
 failures bigint not null default 0
);
create table paco_voice.calls(
 id uuid primary key default gen_random_uuid(),
 student uuid references auth.users on delete set null,
 credit uuid references paco_voice.credits on delete set null,
 tier text not null, stamp date not null references paco_voice.days,
 request_id uuid, proof uuid not null default gen_random_uuid(),
 simulated boolean not null, created timestamptz not null,
 seconds integer not null check(seconds>0),
 held bigint not null check(held>0), base bigint not null check(base>=0),
 rate bigint not null check(rate>0),
 connected timestamptz, deadline timestamptz not null, heartbeat timestamptz not null,
 state text not null default 'reserved' check(state in ('reserved','connected','unknown','settled')),
 settled timestamptz, charged integer, cost bigint,
 unique(student,request_id),
 check((state='settled')=(settled is not null and charged is not null and cost is not null))
);
create unique index voice_one_open on paco_voice.calls(student) where state<>'settled';
create index voice_timeout on paco_voice.calls(heartbeat) where state in ('reserved','connected');
create index voice_retention on paco_voice.calls(settled);
create index voice_credit on paco_voice.calls(credit);
create index voice_day on paco_voice.calls(stamp);
create index voice_rate on paco_voice.calls(student,created);
create table paco_voice.alerts(
 stamp date not null, period text not null check(period in ('month','day')),
 threshold integer not null check(threshold in (80,90,100)),
 primary key(stamp,period,threshold)
);
create table paco_voice.audit(
 actor uuid references auth.users on delete set null, happened timestamptz not null,
 action text not null check(action in ('stop','resume','overrun','uncertain'))
);
create index voice_audit_actor on paco_voice.audit(actor);

-- Serializing a short database operation avoids a network lease or cross-instance
-- races. Lock order is control → call → original grant and original day. No
-- provider operation is ever performed in this transaction.
create function paco_voice.settle(sid uuid,evidence uuid,elapsed integer,amount bigint,at_time timestamptz)
returns boolean language plpgsql set search_path='' as $$
declare c paco_voice.calls; charged_seconds integer;
begin
 perform 1 from paco_voice.control for update;
 select * into c from paco_voice.calls where id=sid and proof=evidence for update;
 if not found or c.state='settled' then return false; end if;
 if elapsed is null or elapsed<0 or amount is null or amount<0 or at_time<c.created then
   raise exception 'invalid_voice_evidence';
 end if;
 -- An overrun is a platform incident. Never debit above the accepted duration.
 charged_seconds=least(elapsed,c.seconds);
 update paco_voice.calls set settled=at_time,state='settled',charged=charged_seconds,cost=amount where id=sid;
 update paco_voice.credits set used=used+charged_seconds where id=c.credit;
 update paco_voice.days set reserved=reserved-c.held,confirmed=confirmed+amount,
   free=free+case when c.tier='free' then charged_seconds else 0 end,
   premium=premium+case when c.tier='premium' then charged_seconds else 0 end,
   pilot=pilot+case when c.tier='pilot' then charged_seconds else 0 end,
   failures=failures+case when charged_seconds=0 then 1 else 0 end where stamp=c.stamp;
 if amount>c.held or elapsed>c.seconds then
   update paco_voice.control set stopped=true,incident=true where singleton;
   insert into paco_voice.audit values(null,at_time,'overrun');
   perform paco_voice.close_calls(null,null,at_time,false);
 end if;
 return true;
end $$;

-- The simulator itself supplies the trusted clock. A real provider timeout
-- never frees a reservation. Unknown items form the reconciliation queue.
create function paco_voice.close_calls(owner_id uuid,sid uuid,at_time timestamptz,expired_only boolean)
returns void language plpgsql set search_path='' as $$
declare c paco_voice.calls; elapsed integer;
begin
 for c in select * from paco_voice.calls where state in ('reserved','connected')
   and (owner_id is null or student=owner_id) and (sid is null or id=sid)
   and (not expired_only or heartbeat<=at_time) for update
 loop
   if c.simulated then
     elapsed=case when c.connected is null then 0 else
        greatest(0,least(c.seconds,ceil(extract(epoch from least(at_time,c.heartbeat,c.deadline)-c.connected))::int)) end;
     perform paco_voice.settle(c.id,c.proof,elapsed,
       case when c.connected is null then 0 else c.base+c.rate*elapsed end,at_time);
   else
     update paco_voice.calls set state='unknown' where id=c.id;
     insert into paco_voice.audit values(null,at_time,'uncertain');
   end if;
 end loop;
end $$;

create function paco_voice.erase() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from paco_voice.control for update;
 perform paco_voice.close_calls(old.id,null,clock_timestamp(),false);
 delete from paco_voice.calls where student=old.id and state='settled';
 update paco_voice.calls set student=null,credit=null,request_id=null where student=old.id;
 return old;
end $$;
create trigger erase_voice before delete on auth.users for each row execute function paco_voice.erase();

-- Alerts remain unique even after an unused commitment is released.
create function paco_voice.monitor(d date,monthly bigint,daily bigint)
returns void language sql set search_path='' as $$
 insert into paco_voice.alerts
 select periods.stamp,periods.period,t.threshold
 from (values(date_trunc('month',d::timestamp)::date,'month',monthly),(d,'day',daily)) periods(stamp,period,cap)
 cross join (values(80),(90),(100)) t(threshold)
 where periods.cap>0 and
    (select sum(confirmed+reserved) from paco_voice.days where stamp between periods.stamp and d)*100>=periods.cap*t.threshold
 on conflict do nothing
$$;

create function paco_voice.run(uid uuid,act text,args jsonb,fixture_time timestamptz,simulator boolean)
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
     or setup>c.base or rate>c.rate or (c.tier='premium' and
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
 if plan_name is null or plan_name not in ('free','pilot','premium') or allowance is null or allowance not between 0 and 86400
    or (plan_name='premium' and (first_at is null or last_at is null or t<first_at or t>=last_at
       or last_at-first_at>interval '32 days')) then
    allowance=0;
    if act='reserve' then outcome='forbidden'; end if;
 else
   if plan_name<>'premium' then first_at=null; last_at=null; end if;
   select * into grant_row from paco_voice.credits where student=uid and tier=plan_name
      and (since is null or (since<last_at and until_at>first_at)) order by since limit 1 for update;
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

create function public.voice_ledger(p_user uuid,p_action text,p_input jsonb)
returns jsonb language sql security definer set search_path='' as $$
 select paco_voice.run(p_user,p_action,p_input,null,true)
$$;
do $$
declare name text;
begin
 for name in select tablename from pg_tables where schemaname='paco_voice' loop
   execute format('alter table paco_voice.%I enable row level security',name);
 end loop;
end $$;
revoke all on all tables in schema paco_voice from public,anon,authenticated,service_role;
revoke all on all functions in schema paco_voice from public,anon,authenticated,service_role;
revoke all on function public.voice_ledger(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.voice_ledger(uuid,text,jsonb) to service_role;
