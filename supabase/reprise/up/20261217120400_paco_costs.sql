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
do $guard$
begin
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.marketing_action(text,jsonb)'))
    is distinct from 'bdb406947b1971151cf20653002f025c' then
    raise exception 'monmono_drift_marketing_action';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.invoice_book(text,jsonb)'))
    is distinct from '0a781e19452cd506e7e7780714079099' then
    raise exception 'monmono_drift_invoice_book';
  end if;
  if to_regnamespace('paco_finance') is not null then
    raise exception 'monmono_schema_exists';
  end if;
end $guard$;
-- No learner content. No dependency on an active account for historical costs.
create schema paco_finance;
revoke all on schema paco_finance from public,anon,authenticated,service_role;
create table paco_finance.rates (
  id uuid primary key default gen_random_uuid(), mode text not null check(mode in ('test','live')),
  effective timestamptz not null, created_at timestamptz not null default now(), actor uuid not null,
  source text not null check (source in ('provider','contract','simulation')),
  fx int not null check(fx between 1 and 2000000),
  input_price int not null check(input_price between 1 and 400000),
  cached_price int not null check(cached_price between 0 and input_price),
  output_price int not null check(output_price between 1 and 1600000),
  audio_price int not null check(audio_price between 1 and 3000000),
  transcript_price int not null check(transcript_price between 1 and 5000000),
  credit_price int not null check(credit_price between 0 and 1000),
  covered boolean not null, unique(mode,effective),
  check(covered=(credit_price=0)),check(mode='test' or source<>'simulation')
);
create table paco_finance.calls (
  id uuid primary key default gen_random_uuid(), mode text not null check(mode in ('test','live')),
  at_time timestamptz not null, actor_hash text not null check(length(actor_hash)=64),
  operation uuid not null, tier text not null check(tier in ('free','pilot','premium','trial')),
  bucket text not null check(bucket in ('text','audio','voice')),
  feature text not null check(feature in ('chat','analysis','transcribe','oral','voice')),
  vendor text not null check(vendor in ('openai','elevenlabs')),
  model text not null check(model in ('gpt-4.1-mini','gpt-4o-mini-transcribe','eleven_flash_v2_5')),
  currency text not null check(currency in ('USD','credits')),
  rate uuid not null references paco_finance.rates, duration_ms int check(duration_ms between 1 and 90000),
  input_tokens int, output_tokens int, cached_tokens int, units int,
  provider_limit int not null check(provider_limit>0), provision bigint not null check(provision>=0),
  estimated bigint check(estimated>=0), actual bigint check(actual>=0),
  reconciled_at timestamptz, reviewed_by uuid,
  unique(mode,actor_hash,operation,model)
);
create index paco_cost_period on paco_finance.calls(mode,at_time,bucket);
create table paco_finance.alerts (
  mode text not null, period date not null, bucket text not null, level int not null check(level in (80,90,100)),
  happened timestamptz not null, primary key(mode,period,bucket,level)
);
create table paco_finance.withdrawals (
  id uuid primary key default gen_random_uuid(), mode text not null check(mode in ('test','live')),
  owner uuid references auth.users on delete set null, subscription text not null,
  offer text, received_at timestamptz not null default now(), terms text not null check(length(terms) between 1 and 100),
  state text not null default 'pending' check(state in ('pending','review','refund_due','refunded','closed')),
  decided_at timestamptz, unique(mode,subscription)
);
create index withdrawal_owner on paco_finance.withdrawals(owner,mode);
create table paco_finance.history (
  id bigint generated always as identity primary key,
  ticket uuid not null references paco_finance.withdrawals, at_time timestamptz not null default now(),
  actor uuid not null, decision text not null, reference text check(length(reference) between 3 and 90)
);
create index withdrawal_trail on paco_finance.history(ticket,at_time);
alter table paco_finance.rates enable row level security;
alter table paco_finance.calls enable row level security;
alter table paco_finance.alerts enable row level security;
alter table paco_finance.withdrawals enable row level security;
alter table paco_finance.history enable row level security;
revoke all on all tables in schema paco_finance from public,anon,authenticated,service_role;

create function public.paco_cost_action(p_mode text,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 j jsonb:=p_input; t timestamptz; period_start date; month_start timestamptz; uid uuid:=(j->>'user')::uuid;
 item paco_finance.calls; r paco_finance.rates; col text; cap bigint; committed bigint;
 total bigint; held bigint; max_units int; estimate bigint; tokens_in int; tokens_out int;
 grant_max int; grant_units int; open_grant bigint; free_global bigint;
 cached int; exceeded boolean:=false; result jsonb; bucket_name text:=j->>'bucket';
begin
 if p_mode is null or p_mode not in ('test','live') then raise exception 'invalid_scope'; end if;
 if p_action in ('dashboard','price','reconcile') and not exists(
   select from studio.studio_members where user_id=uid and role='admin'
 ) then raise exception 'admin_required'; end if;
 -- All mutations take one short lock per environment, including settlements.
 if p_action in ('reserve','settle','price','reconcile') then
   perform pg_advisory_xact_lock(9240027,case when p_mode='live' then 810 else 811 end);
 end if;
 t:=clock_timestamp();
 period_start:=date_trunc('month',t at time zone 'Europe/Paris')::date;
 month_start:=period_start::timestamp at time zone 'Europe/Paris';
 if p_action='price' then
   if (j->>'effective')::timestamptz<t-interval '2 minutes' then raise exception 'historical_rate'; end if;
   insert into paco_finance.rates(mode,effective,actor,source,fx,input_price,cached_price,output_price,audio_price,transcript_price,credit_price,covered)
   values(p_mode,greatest((j->>'effective')::timestamptz,t),uid,j->>'source',(j->>'fx')::int,(j->>'input')::int,
   (j->>'cached')::int,(j->>'output')::int,(j->>'audio')::int,(j->>'transcript')::int,(j->>'credit')::int,(j->>'covered')::boolean);
   return '{"ok":true}';
 end if;
 if p_action='available' then
   select * into r from paco_finance.rates where mode=p_mode and effective<=t order by effective desc limit 1;
   if not found then return '{}'::jsonb; end if;
   select coalesce((j#>>'{caps,global}')::bigint,0)-coalesce(sum(coalesce(actual,estimated,provision)),0)
     into free_global from paco_finance.calls where mode=p_mode and at_time>=month_start;
   result:='{}'::jsonb;
   foreach col in array array['text','audio','voice'] loop
     select coalesce((j#>>array['caps',col])::bigint,0)-coalesce(sum(coalesce(actual,estimated,provision)),0)
       into open_grant from paco_finance.calls where mode=p_mode and at_time>=month_start and bucket=col;
     held:=case col when 'text' then ceil(50000::numeric*r.fx/1000000)
       when 'audio' then ceil(60000::numeric*r.fx/1000000)
       else ceil(60000::numeric*r.fx/1000000)+ceil(10000::numeric*r.fx/1000000)+240*r.credit_price end;
     result:=result||jsonb_build_object(col,least(open_grant,free_global)>=held);
   end loop;
   return result;
 end if;
 if p_action='reserve' then
   select * into r from paco_finance.rates where mode=p_mode and effective<=t order by effective desc limit 1;
   if not found then return '{"ok":false,"reason":"price"}'; end if;
   max_units:=(j->>'max')::int;
   if max_units is null or max_units not between 1 and 60000 then raise exception 'invalid_limit'; end if;
   held:=case when j->>'model'='eleven_flash_v2_5' then max_units::bigint*r.credit_price
       else ceil(max_units::numeric*r.fx/1000000) end;
   foreach col in array array['global',bucket_name] loop
     cap:=(j#>>array['caps',col])::bigint;
     if cap is null or cap<=0 then return '{"ok":false,"reason":"closed"}'; end if;
     select coalesce(sum(coalesce(actual,estimated,provision)),0) into committed
       from paco_finance.calls where mode=p_mode and at_time>=month_start and (col='global' or bucket=col);
     if committed+held>cap then exceeded:=true; end if;
   end loop;
   if exceeded then return '{"ok":false,"reason":"limit"}'; end if;
   insert into paco_finance.calls(mode,at_time,actor_hash,operation,tier,bucket,feature,vendor,model,currency,rate,duration_ms,provider_limit,provision)
   values (p_mode,t,encode(sha256(convert_to('monmono:finance:v1:'||uid::text,'UTF8')),'hex'),
     (j->>'operation')::uuid,j->>'tier',bucket_name,j->>'feature',j->>'vendor',j->>'model',j->>'currency',r.id,
     (j->>'duration')::int,max_units,held)
   on conflict do nothing returning * into item;
   if not found then return '{"ok":false,"reason":"duplicate"}'; end if;
   -- Grant counters never reset with the calendar month. Refusal rolls
   -- back this new provision, including any earlier grant increment.
   if p_mode='live' and t+interval '60 seconds'>=timestamptz '2027-01-13 23:00:00+00'
      then raise exception 'grant_expired'; end if;
   foreach col in array array['openai','eleven','voice'] loop
     if (col='voice' and bucket_name<>'voice') or (col='eleven' and item.vendor<>'elevenlabs')
        or (col='openai' and item.vendor<>'openai') then continue; end if;
     grant_max:=(j#>>array['grants',col])::int;
     grant_units:=case when col<>'voice' then max_units when item.vendor='openai' then max_units*2 else max_units*1000 end;
     if grant_max is null or grant_max<grant_units or grant_max>(
       case col when 'openai' then 15000000 when 'eleven' then 3000 else 10000000 end)
       then raise exception 'grant_closed'; end if;
     insert into studio.paco_limits as l(key,stamp,hits) values('coach:v1:'||col,t,grant_units)
       on conflict(key) do update set hits=l.hits+excluded.hits, stamp=t where l.hits<=grant_max-excluded.hits;
     if not found then raise exception 'grant_limit'; end if;
   end loop;
 elsif p_action in ('settle','reconcile') then
   select * into item from paco_finance.calls where id=(j->>'id')::uuid and mode=p_mode for update;
   if not found then raise exception 'attempt_missing'; end if;
   bucket_name:=item.bucket;
   if p_action='reconcile' then
     if item.actual is not null or j->>'actual' is null then raise exception 'invalid_reconciliation'; end if;
     update paco_finance.calls set actual=(j->>'actual')::bigint,reviewed_by=uid,reconciled_at=t where id=item.id;
   elsif item.estimated is null then
     select * into strict r from paco_finance.rates where id=item.rate;
     tokens_in:=(j->>'input')::int; tokens_out:=(j->>'output')::int; cached:=coalesce((j->>'cached')::int,0);
     if item.vendor='elevenlabs' then
       estimate:=(j->>'units')::bigint*r.credit_price;
     elsif tokens_in>=0 and tokens_out>=0 and cached between 0 and tokens_in then
       estimate:=ceil((case when item.model='gpt-4.1-mini' then
         (tokens_in-cached)::numeric*r.input_price+cached::numeric*r.cached_price+tokens_out::numeric*r.output_price
         else tokens_in::numeric*r.audio_price+tokens_out::numeric*r.transcript_price end)*r.fx/1000000000000);
     end if;
     if estimate is null then return '{"ok":false,"reason":"unknown"}'; end if;
     update paco_finance.calls set input_tokens=tokens_in, output_tokens=tokens_out,cached_tokens=(j->>'cached')::int,
       units=(j->>'units')::int, estimated=estimate where id=item.id;
   end if;
   if item.at_time<month_start then return '{"ok":true}'; end if;
 elsif p_action='report' then
   select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'at',a.at_time,'account',a.actor_hash,
     'feature',a.feature,'plan',case when a.tier='trial' then 'free' else a.tier end,
     'units',case when a.bucket='voice' then ceil(coalesce(a.duration_ms,0)/1000.0) else 1 end,
     'micros',coalesce(a.actual,a.estimated,a.provision),'state',
     case when a.actual is not null then 'actual' when a.estimated is not null then 'estimated' else 'incomplete' end,
     'capped',coalesce(l.capped,false)) order by a.at_time,a.id),'[]'::jsonb) into result
     from (select * from paco_finance.calls where mode=p_mode and at_time>=(j->>'from')::timestamptz
       and at_time<(j->>'to')::timestamptz order by at_time,id limit 1000 offset (j->>'offset')::int) a
     left join lateral (
       select (count(*)>=q.month_cap or count(*)>=q.lifetime_cap or
         count(*) filter(where (x.created_at at time zone 'Europe/Paris')::date=(a.at_time at time zone 'Europe/Paris')::date)>=q.day_cap) as capped
       from billing_private.quota_operations q join public.quotas u on u.id=q.id
       join public.quotas x on x.user_id=u.user_id and x.feature=u.feature and x.success
       join billing_private.quota_operations z on z.id=x.id and z.tier=q.tier and z.mode=q.mode
       where q.id=a.operation and q.mode=p_mode and x.created_at>=q.window_start
       and (q.window_end is null or x.created_at<q.window_end)
       group by q.month_cap,q.lifetime_cap,q.day_cap
     ) l on true;
   return result;
 elsif p_action='rate' then
   return coalesce((select to_jsonb(e)-'actor' from paco_finance.rates e where mode=p_mode and effective<=t order by effective desc limit 1),'{}'::jsonb);
 elsif p_action='dashboard' then
   return jsonb_build_object('at',t,'since',month_start,'end',(period_start+interval '1 month') at time zone 'Europe/Paris',
    'rates',coalesce((select jsonb_agg(to_jsonb(k)-'actor') from (select * from paco_finance.rates where mode=p_mode order by effective desc limit 10) k),'[]'),
    'activeRate', (select to_jsonb(k)-'actor' from paco_finance.rates k where mode=p_mode and effective<=t order by effective desc limit 1),
    'alerts',coalesce((select jsonb_agg(jsonb_build_object('bucket',bucket,'level',level)) from paco_finance.alerts where mode=p_mode and period=period_start),'[]'),
    'subscribers',(select count(*) from public.entitlements where stripe_mode=p_mode and paid_until>t and paid_from<=t and status in ('active','past_due','unpaid')),
    'unresolved',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'at',k.at_time,'model',k.model,'amount',coalesce(k.estimated,k.provision))) from
      (select * from paco_finance.calls where mode=p_mode and actual is null order by at_time desc limit 50) k),'[]'),
    'totals',coalesce((select jsonb_agg(to_jsonb(k)) from
      (select bucket,sum(coalesce(actual,estimated,0)) spent,
      sum(case when actual is null and estimated is null then provision else 0 end) pending,
      sum(case when tier in ('free','trial') then coalesce(actual,estimated,provision) else 0 end) unpaid
      from paco_finance.calls where mode=p_mode and at_time>=month_start group by bucket) k),'[]'));
 else raise exception 'unknown_action'; end if;
 foreach col in array array['global',bucket_name] loop
   cap:=(j#>>array['caps',col])::bigint;
   select coalesce(sum(coalesce(actual,estimated,provision)),0) into total
     from paco_finance.calls where mode=p_mode and at_time>=month_start and (col='global' or bucket=col);
   insert into paco_finance.alerts(mode,period,bucket,level,happened)
    select p_mode,period_start,col,n,t from unnest(array[80,90,100]) n where cap>0 and total*100>=cap*n
    on conflict do nothing;
 end loop;
 return jsonb_build_object('ok',true,'id',item.id);
end $$;
revoke all on function public.paco_cost_action(text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.paco_cost_action(text,text,jsonb) to service_role;

-- An independent right of withdrawal. Never implicitly cancel or refund.
create function public.contract_action(p_mode text,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=(p_input->>'user')::uuid; ticket paco_finance.withdrawals;
  sub public.entitlements; state_to text:=p_input->>'decision'; proof text:=p_input->>'proof';
begin
 if uid is null or p_mode not in ('test','live') then raise exception 'contract_scope'; end if;
 if p_action in ('list','decide') then
   if not exists(select from studio.studio_members where user_id=uid and role='admin') then raise exception 'admin_required'; end if;
   if p_action='list' then
     return (select coalesce(jsonb_agg(to_jsonb(k)),'[]') from (
       select w.id,w.subscription,w.offer,w.received_at,w.state,w.decided_at,w.terms,
         (select jsonb_agg(jsonb_build_object('decision',decision,'at',at_time,'reference',reference) order by at_time)
          from paco_finance.history h where h.ticket=w.id) as trail
       from paco_finance.withdrawals w where w.mode=p_mode
       order by w.state in ('closed','refunded'),w.received_at desc limit 200) k);
   end if;
   select * into ticket from paco_finance.withdrawals where mode=p_mode and id=(p_input->>'id')::uuid for update;
   if not found or ticket.state in ('closed','refunded') or state_to=ticket.state
     or state_to not in ('review','refund_due','refunded','closed') or proof is null
     or (state_to='refunded' and (ticket.state<>'refund_due' or proof !~ '^re_[A-Za-z0-9]+$'))
     or (ticket.state='refund_due' and state_to<>'refunded') then raise exception 'contract_transition'; end if;
   insert into paco_finance.history(ticket,actor,decision,reference) values(ticket.id,uid,state_to,proof);
   update paco_finance.withdrawals set state=state_to,decided_at=now() where id=ticket.id;
   return '{"ok":true}';
 end if;
 if p_action not in ('status','submit') then raise exception 'contract_action'; end if;
 select * into sub from public.entitlements where user_id=uid and stripe_mode=p_mode and subscription_id is not null for share;
 if not found then return '{"ticket":null,"available":false}'; end if;
 if p_action='submit' then
   if sub.paid_from is null or sub.invoice_id is null or sub.subscription_id is null or
     (p_input->>'version') is distinct from sub.sync_revision::text then raise exception 'contract_changed'; end if;
   insert into paco_finance.withdrawals(mode,owner,subscription,offer,terms)
     values(p_mode,uid,sub.subscription_id,sub.offer_code,coalesce(nullif(p_input->>'terms',''),'non-renseignées'))
     on conflict(mode,subscription) do nothing;
 end if;
 select * into ticket from paco_finance.withdrawals where mode=p_mode and subscription=sub.subscription_id and owner=uid;
 return jsonb_build_object('available',sub.paid_from is not null and sub.invoice_id is not null,'version',sub.sync_revision,
  'offer',sub.offer_code,'ticket',case when ticket.id is not null then jsonb_build_object(
   'id',ticket.id,'at',ticket.received_at,'state',ticket.state,'decisionAt',ticket.decided_at,'mode',ticket.mode) end);
end $$;
revoke all on function public.contract_action(text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.contract_action(text,text,jsonb) to service_role;
do $guard$
begin
  if exists (
    select from pg_class c cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where c.oid in (
      'paco_finance.history'::regclass,
      'paco_finance.withdrawals'::regclass,
      'paco_finance.alerts'::regclass,
      'paco_finance.calls'::regclass,
      'paco_finance.rates'::regclass
    ) and (not c.relrowsecurity or has_table_privilege(r, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      or has_any_column_privilege(r, c.oid, 'SELECT,INSERT,UPDATE'))
  ) then
    raise exception 'monmono_unsafe_table';
  end if;
  if exists (
    select from pg_proc p cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where p.oid in (
      'public.paco_cost_action(text,text,jsonb)'::regprocedure,
      'public.contract_action(text,text,jsonb)'::regprocedure
    ) and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'],false)
      or has_function_privilege(r, p.oid, 'EXECUTE') is distinct from (r='service_role'))
  ) then
    raise exception 'monmono_unsafe_function';
  end if;
end $guard$;
