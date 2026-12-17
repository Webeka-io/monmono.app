-- Optional Meta measurement. No trigger on Auth, Stripe or student tables.
-- A failure here can never roll back an account, a payment or an entitlement.
-- Expose only marketing_action to the server. No browser role can access it.
create schema marketing_private;
revoke all on schema marketing_private from public, anon, authenticated, service_role;

create table marketing_private.choices (
  ref text primary key check (ref ~ '^[0-9a-f]{64}$'),
  purpose text not null default 'meta_advertising' check (purpose='meta_advertising'),
  version integer not null default 2,
  choice text not null check (choice in ('accepted','refused')),
  owner uuid references auth.users(id) on delete cascade,
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  unique(ref,owner),
  check (expires_at>issued_at and (choice='accepted' or owner is null))
);
create index marketing_choice_expiry on marketing_private.choices(expires_at);
create index marketing_choice_owner on marketing_private.choices(owner) where owner is not null;

-- Each accepted context is a snapshot from exactly one browser action.
-- No IP, email, full URL, Stripe identifier, token or account data in payloads.
create table marketing_private.contexts (
  id uuid primary key default gen_random_uuid(),
  ref text not null,
  owner uuid not null,
  foreign key(ref,owner) references marketing_private.choices(ref,owner) on delete cascade,
  session_key text unique check (session_key ~ '^[0-9a-f]{64}$'),
  started_at timestamptz not null,
  url text not null check (url in ('/','/premium')),
  ua text not null check (length(ua) between 8 and 512 and ua ~ '^[ -~]+$' and ua !~* '@|\mstripe\M'),
  fbp text check (fbp ~ '^fb[.][0-3][.][0-9]{13}[.][0-9]{1,20}$'),
  fbc text check (length(fbc)<=519 and fbc ~ '^fb[.][0-3][.][0-9]{13}[.][A-Za-z0-9._-]+$'),
  check (fbp is not null or fbc is not null)
);
create unique index marketing_signup_context on marketing_private.contexts(owner) where session_key is null;
create index marketing_context_owner on marketing_private.contexts(owner,started_at);
create index marketing_context_ref on marketing_private.contexts(ref);
create index marketing_context_expiry on marketing_private.contexts(started_at);

-- A brief business marker survives revocation. A second departure with a
-- reused session must never acquire a different browser's attribution.
create table marketing_private.seen (
  owner uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('CompleteRegistration','InitiateCheckout','Subscribe')),
  business_key text not null,
  recorded_at timestamptz not null default clock_timestamp(),
  primary key(event,business_key),
  check (case when event='InitiateCheckout' then business_key ~ '^[0-9a-f]{64}$' else business_key=owner::text end)
);
create index marketing_seen_owner on marketing_private.seen(owner,event);
create index marketing_seen_expiry on marketing_private.seen(recorded_at);

create table marketing_private.queue (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique default gen_random_uuid(),
  context_id uuid not null references marketing_private.contexts(id) on delete cascade,
  event_name text not null check (event_name in ('CompleteRegistration','InitiateCheckout','Subscribe')),
  event_time timestamptz not null,
  due_at timestamptz not null default clock_timestamp(),
  attempts integer not null default 0 check (attempts between 0 and 5),
  lease uuid,
  lease_until timestamptz,
  unique(context_id,event_name),
  check ((lease is null)=(lease_until is null))
);
create index marketing_queue_due on marketing_private.queue(due_at) where lease is null;
create index marketing_queue_stale on marketing_private.queue(lease_until) where lease is not null;

-- A finite technical vocabulary only. Never store provider errors or payloads.
create table marketing_private.totals (
  event text not null,
  result text not null check (result in ('skipped','accepted','retry','failed')),
  reason text not null,
  count bigint not null default 1,
  primary key(event,result,reason)
);
alter table marketing_private.choices enable row level security;
alter table marketing_private.contexts enable row level security;
alter table marketing_private.seen enable row level security;
alter table marketing_private.queue enable row level security;
alter table marketing_private.totals enable row level security;

create function marketing_private.count_result(p_event text,p_result text,p_reason text)
returns void language sql set search_path='' as $$
  insert into marketing_private.totals as t(event,result,reason)
  values(p_event,p_result,p_reason)
  on conflict(event,result,reason) do update set count=t.count+1
$$;

-- Bind a positive decision only to the same device and the first account
-- observed on it. Reading an expired/revoked choice cannot restore it.
create function marketing_private.decision(p_ref text,p_user uuid)
returns marketing_private.choices language plpgsql set search_path='' as $$
declare c marketing_private.choices;
begin
  select * into c from marketing_private.choices where ref=p_ref for update;
  if not found then return null; end if;
  if c.expires_at<=clock_timestamp() or (c.choice='accepted' and
    (c.version<>2 or (c.owner is not null and p_user is not null and c.owner<>p_user)))
  then
    delete from marketing_private.choices where ref=p_ref;
    return null;
  end if;
  if c.choice='accepted' and p_user is not null and c.owner is null then
    update marketing_private.choices set owner=p_user where ref=p_ref returning * into c;
  end if;
  return c;
end $$;

create view marketing_private.permitted with (security_invoker=true) as
  select c.*,a.issued_at,a.expires_at
  from marketing_private.contexts c
  join marketing_private.choices a on a.ref=c.ref and a.owner=c.owner
  where a.choice='accepted' and a.version=2 and a.issued_at<=c.started_at and a.expires_at>now()
    and c.started_at>now()-interval '6 days';

-- The account must have originated in this signup. Confirmation on another
-- device does not import cookies from that device. A login has no context.
create function marketing_private.confirm_signup(p_user uuid)
returns void language plpgsql set search_path='' as $$
begin
  insert into marketing_private.queue(context_id,event_name,event_time)
  select c.id,'CompleteRegistration',u.email_confirmed_at
  from marketing_private.permitted c join auth.users u on u.id=c.owner
  where c.owner=p_user and c.session_key is null
    and u.created_at=c.started_at and u.email_confirmed_at between c.started_at and c.started_at+interval '24 hours'
    and u.email_confirmed_at<=clock_timestamp()
  on conflict (context_id,event_name) do nothing;
end $$;

-- The caller separately verifies the complete Stripe account history,
-- paid invoice, amount, product and Checkout session. Independently require
-- that the Premium ledger has activated that one and only paid period.
create view marketing_private.first_period with (security_invoker=true) as
  select c.id as context_id,c.owner,c.session_key,c.started_at,c.issued_at,
    c.ref,e.customer_id,e.invoice_id,e.subscription_id,b.since
  from marketing_private.permitted c
  join public.entitlements e on e.user_id=c.owner
  join billing_private.periods b on b.user_id=e.user_id and b.invoice=e.invoice_id
    and b.subscription=e.subscription_id and b.mode=e.stripe_mode
  where c.session_key is not null and e.stripe_mode='live' and e.status='active'
    and e.paid_from=b.since and e.paid_until<=b.until_at and e.paid_until>now()
    and e.customer_id is not null and e.price_id is not null
    and b.since between date_trunc('second',c.started_at) and c.started_at+interval '24 hours'
    and not exists(select from billing_private.periods old
      where old.user_id=e.user_id and old.mode='live' and old.invoice<>b.invoice)
    and not exists(select from marketing_private.seen s where s.owner=e.user_id and s.event='Subscribe');

create function marketing_private.finish(p_id uuid,p_lease uuid,p_state text,p_reason text)
returns void language plpgsql set search_path='' as $$
declare q marketing_private.queue; result text:=p_state; next_at timestamptz;
begin
  select * into q from marketing_private.queue where id=p_id and lease=p_lease for update;
  if not found then return; end if;
  if result='retry' then
    next_at=clock_timestamp()+make_interval(mins=>(array[1,5,30,120])[q.attempts]);
    if q.attempts>=5 or next_at>=q.event_time+interval '6 days' then result='failed'; end if;
  end if;
  if result='retry' then
    update marketing_private.queue set lease=null,lease_until=null,due_at=next_at where id=p_id;
  else
    delete from marketing_private.queue where id=p_id;
    -- Registration has no subsequent billing use. After Subscribe, the
    -- context can go as soon as the other delivery is complete.
    delete from marketing_private.contexts c where c.id=q.context_id
      and (c.session_key is null or exists(select from marketing_private.seen s
          where s.owner=c.owner and s.event='Subscribe'))
      and not exists(select from marketing_private.queue other where other.context_id=c.id);
  end if;
  perform marketing_private.count_result(q.event_name,result,p_reason);
end $$;

create function marketing_private.sweep()
returns void language plpgsql set search_path='' as $$
declare q marketing_private.queue;
begin
  delete from marketing_private.choices where expires_at<=now() or (version<>2 and choice='accepted');
  delete from marketing_private.contexts where started_at<=now()-interval '6 days';
  delete from marketing_private.seen where recorded_at<=now()-interval '7 days';
  for q in select * from marketing_private.queue where lease_until<=now()
    order by lease_until limit 100 for update skip locked
  loop
    perform marketing_private.finish(q.id,q.lease,'retry','lease_timeout');
  end loop;
end $$;

create function public.marketing_action(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  stamp timestamptz:=clock_timestamp();
  consent_ref text:=p_input->>'ref'; user_key uuid:=(p_input->>'user')::uuid;
  decision marketing_private.choices;
  session_hash text:=p_input->>'session'; source_path text:=p_input->>'url';
  browser text:=p_input->>'ua'; browser_id text:=p_input->>'fbp'; click_id text:=p_input->>'fbc';
  created timestamptz; confirmed timestamptz; paid timestamptz; checkout_created timestamptz;
  context_key uuid; event text; reason text:=p_input->>'reason'; result text:=p_input->>'state';
  row_id uuid:=(p_input->>'id')::uuid; lease_id uuid:=(p_input->>'lease')::uuid;
  payload jsonb;
begin
  if jsonb_typeof(p_input) is distinct from 'object' or octet_length(p_input::text)>8192 then
    raise exception 'marketing_input';
  end if;
  if p_action='revoke' then
    delete from marketing_private.choices where ref=consent_ref;
    return '{}';
  elsif p_action='consent' then
    if consent_ref is null or consent_ref=p_input->>'previous' then raise exception 'marketing_ref'; end if;
    delete from marketing_private.choices where ref=p_input->>'previous';
    insert into marketing_private.choices(ref,choice,owner,issued_at,expires_at)
      values(consent_ref,p_input->>'choice',case when p_input->>'choice'='accepted' then user_key end,
        stamp,stamp+interval '6 months') returning * into decision;
  elsif p_action='read' then
    decision=marketing_private.decision(consent_ref,user_key);
  end if;
  if p_action in ('consent','read') then
    return jsonb_build_object('choice',coalesce(decision.choice,'unknown'),'at',decision.issued_at);
  end if;

  if p_action in ('register','checkout') then
    event=case when p_action='register' then 'CompleteRegistration' else 'InitiateCheckout' end;
    decision=marketing_private.decision(consent_ref,user_key);
    if user_key is null or decision.choice is distinct from 'accepted' or decision.owner is distinct from user_key then
      perform marketing_private.count_result(event,'skipped','no_consent');
      return '{}';
    end if;
    if p_action='checkout' then checkout_created=(p_input->>'created')::timestamptz; end if;
    select created_at,email_confirmed_at into created,confirmed from auth.users where id=user_key;
    if created is null or created>stamp or
       (p_action='register' and (created<stamp-interval '2 minutes' or created<decision.issued_at or session_hash is not null)) or
       (p_action='checkout' and (confirmed is null or confirmed>stamp or source_path is distinct from '/premium'
            or checkout_created is null or checkout_created>stamp+interval '30 seconds'
            or checkout_created<stamp-interval '24 hours'
            or checkout_created<date_trunc('second',greatest(confirmed,decision.issued_at))
            or session_hash is null or session_hash !~ '^[0-9a-f]{64}$')) then
      perform marketing_private.count_result(event,'skipped','unverified_action');
      return '{}';
    end if;
    -- The business operation is consumed even when browser identifiers are
    -- missing. A later callback or opening the same session cannot fill them in.
    insert into marketing_private.seen(owner,event,business_key)
      values(user_key,event,coalesce(session_hash,user_key::text)) on conflict do nothing;
    if not found then return '{}'; end if;
    if browser_id !~ '^fb[.][0-3][.][0-9]{13}[.][0-9]{1,20}$' then browser_id=null; end if;
    if length(click_id)>519 or click_id !~ '^fb[.][0-3][.][0-9]{13}[.][A-Za-z0-9._-]+$' then click_id=null; end if;
    if source_path is null or source_path not in ('/','/premium') or
       browser is null or length(btrim(browser))=0 or length(browser) not between 8 and 512 or browser !~ '^[ -~]+$' or browser ~* '@|\mstripe\M' or
       (browser_id is null and click_id is null) then
      perform marketing_private.count_result(event,'skipped','invalid_context');
      return '{}';
    end if;
    insert into marketing_private.contexts(ref,owner,session_key,started_at,url,ua,fbp,fbc)
    values(consent_ref,user_key,session_hash,case when p_action='register' then created else stamp end,
      source_path,browser,browser_id,click_id) returning id into context_key;
    if p_action='register' then
      perform marketing_private.confirm_signup(user_key);
    else
      insert into marketing_private.queue(context_id,event_name,event_time) values(context_key,event,stamp);
    end if;
    return '{}';
  elsif p_action='confirm' then
    perform marketing_private.confirm_signup(user_key);
    return '{}';
  elsif p_action='candidates' then
    select coalesce(jsonb_agg(jsonb_build_object('user',owner,'invoice',invoice_id,'customer',customer_id,
                   'subscription',subscription_id) order by owner),'[]'::jsonb) into payload
    from (select distinct owner,invoice_id,customer_id,subscription_id from marketing_private.first_period
          where (p_input->>'after' is null or owner>(p_input->>'after')::uuid)
          order by owner limit 50) candidates;
    return payload;
  elsif p_action='subscribe' then
    paid=(p_input->>'paid_at')::timestamptz;
    if exists(select from marketing_private.seen s where s.owner=user_key and s.event='Subscribe') then return '{}'; end if;
    select c.context_id into context_key from marketing_private.first_period c
    join marketing_private.choices a on a.ref=c.ref
    where c.owner=user_key and c.session_key=session_hash and c.invoice_id=p_input->>'invoice'
      and paid between greatest(date_trunc('second',c.started_at),c.since) and c.started_at+interval '24 hours'
      and paid<=stamp and a.expires_at>clock_timestamp() for update of a;
    if not found then
      perform marketing_private.count_result('Subscribe','skipped','unverified_payment');
      return '{}';
    end if;
    insert into marketing_private.seen(owner,event,business_key) values(user_key,'Subscribe',user_key::text)
      on conflict do nothing;
    if found then
      insert into marketing_private.queue(context_id,event_name,event_time) values(context_key,'Subscribe',paid);
    end if;
    return '{}';
  elsif p_action='skip' then
    if reason is null or reason not in ('stripe_history','stripe_unverified','stripe_expired','stripe_checkout',
       'stripe_temporary','no_consent','expired','missing_context','invalid_context','no_context',
       'no_identifiers','no_user_agent','billing_history','ambiguous_history','unverified_payment',
       'no_session','no_proof','disabled','revoked','configuration','invalid_ua','invalid_identifiers') then
      reason='other';
    end if;
    perform marketing_private.count_result('server','skipped',reason);
    return '{}';
  end if;

  if p_action='claim' then
    perform marketing_private.sweep();
    with candidate as (
      select q.id,c.url,c.ua,c.fbp,c.fbc from marketing_private.queue q
      join marketing_private.permitted c on q.context_id=c.id
      where q.lease is null and q.attempts<5 and q.due_at<=clock_timestamp()
        and q.event_time>clock_timestamp()-interval '6 days'
        and q.event_time<=clock_timestamp() and c.expires_at>clock_timestamp()
      order by q.due_at,q.id limit 1 for update of q skip locked
    )
    update marketing_private.queue q set lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds',
      attempts=q.attempts+1 from candidate c where c.id=q.id
    returning jsonb_strip_nulls(jsonb_build_object(
      'id',q.id,'lease',q.lease,'event_id',q.event_id,'event_name',q.event_name,
      'event_time',floor(extract(epoch from q.event_time))::bigint,'attempts',q.attempts,
      'url',c.url,'ua',c.ua,'fbp',c.fbp,'fbc',c.fbc)) into payload;
    return payload;
  elsif p_action='check' then
    return to_jsonb(exists(
      select from marketing_private.queue q join marketing_private.permitted c on q.context_id=c.id
      where q.id=row_id and q.lease=lease_id and q.lease_until>clock_timestamp()
        and q.event_time>clock_timestamp()-interval '6 days' and c.expires_at>clock_timestamp()));
  elsif p_action='finish' then
    if result is null or result not in ('accepted','retry','failed') then raise exception 'marketing_result'; end if;
    if result='accepted' then reason='accepted';
    elsif reason is null or reason not in ('network','rate_limited','server_error','invalid_response',
        'bad_request','unauthorized','invalid_context','expired','revoked') then reason='other';
    end if;
    if exists(select from marketing_private.queue where id=row_id and lease=lease_id and lease_until>clock_timestamp()) then
      perform marketing_private.finish(row_id,lease_id,result,reason);
    end if;
    return '{}';
  elsif p_action='maintenance' then
    perform marketing_private.sweep();
    -- Confirmation can succeed even when a browser callback is lost.
    perform marketing_private.confirm_signup(c.owner)
      from marketing_private.permitted c join auth.users u on u.id=c.owner
      where c.session_key is null and u.email_confirmed_at is not null
      and not exists(select from marketing_private.queue q where q.context_id=c.id);
    delete from marketing_private.contexts c
      where c.session_key is null and c.started_at<clock_timestamp()-interval '24 hours'
      and not exists(select from marketing_private.queue q where q.context_id=c.id);
    select jsonb_build_object(
      'queued',(select count(*) from marketing_private.queue where lease is null),
      'leased',(select count(*) from marketing_private.queue where lease is not null),
      'registrationPending',(select count(*) from marketing_private.contexts c where c.session_key is null
         and not exists(select from marketing_private.queue q where q.context_id=c.id)),
      'accepted',coalesce(sum(count) filter(where t.result='accepted'),0),
      'failed',coalesce(sum(count) filter(where t.result='failed'),0),
      'retry',coalesce(sum(count) filter(where t.result='retry'),0),
      'skipped',coalesce(sum(count) filter(where t.result='skipped'),0),
      'counts',coalesce(jsonb_agg(jsonb_build_object('event',t.event,'reason',t.reason,'result',t.result,'count',t.count)
        order by t.event,t.reason,t.result),'[]'::jsonb))
      into payload from marketing_private.totals t;
    return payload;
  end if;
  raise exception 'marketing_action';
end $$;

revoke all on all tables in schema marketing_private from public, anon, authenticated, service_role;
revoke all on all functions in schema marketing_private from public, anon, authenticated, service_role;
revoke all on function public.marketing_action(text,jsonb) from public, anon, authenticated;
grant execute on function public.marketing_action(text,jsonb) to service_role;
