-- Older linked accounts were exclusively Stripe test customers. The existing
-- entitlements row and revision remain authoritative. Do not invent a paid
-- invoice or a start date for historical grants without that evidence.
alter table public.entitlements
 add column stripe_mode text not null default 'test' check(stripe_mode in ('test','live')),
 add column current_period_start timestamptz,
 add column cancel_at_period_end boolean not null default false,
 add column cancel_at timestamptz,
 add column price_id text,
 add column invoice_id text,
 add column paid_from timestamptz,
 add column paid_until timestamptz,
 add column synced_at timestamptz,
 add constraint paid_interval check(paid_from is null or paid_until>paid_from);
update public.entitlements set paid_until=current_period_end
 where status='active' and customer_id is not null and subscription_id is not null;
alter table public.stripe_events add column stripe_mode text not null default 'test'
 check(stripe_mode in ('test','live'));
create index billing_sync_due on public.entitlements(stripe_mode,synced_at)
 where customer_id is not null;

create schema billing_private;
revoke all on schema billing_private from public,anon,authenticated,service_role;
create table billing_private.limits (
 user_id uuid references auth.users on delete cascade, action text,
 minute timestamptz not null, hits int not null, primary key(user_id,action)
);
create table billing_private.checkouts (
 user_id uuid primary key references auth.users on delete cascade,
 lease uuid, until_at timestamptz, operation text check(operation in ('checkout','delete')),
 attempt uuid not null default gen_random_uuid(), created_at timestamptz not null default now(),
 placement text check(placement in ('home','debrief','voice','video','progress','exam','settings'))
);
create table billing_private.periods (
 mode text not null check(mode in ('test','live')),
 invoice text not null, user_id uuid not null references auth.users on delete cascade,
 subscription text not null, since timestamptz not null, until_at timestamptz not null,
 primary key(mode,invoice),check(until_at>since)
);
create index billing_periods_owner on billing_private.periods(user_id,subscription,since);
alter table billing_private.limits enable row level security;
alter table billing_private.checkouts enable row level security;
alter table billing_private.periods enable row level security;
revoke all on all tables in schema billing_private from public,anon,authenticated,service_role;

create table public.billing_failures (
 id text primary key, mode text not null check(mode in ('test','live')),
 user_id uuid not null references auth.users on delete cascade,
 event_type text not null, failed_at timestamptz not null default now()
);
create index billing_failures_owner on public.billing_failures(user_id,failed_at);
create table public.billing_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 mode text not null check(mode in ('test','live')),
 customer_id text not null, subscription_id text not null,
 kind text not null check(kind in ('cancel','reactivate')),
 expected_end timestamptz, requested_at timestamptz not null default clock_timestamp(),
 status text not null default 'pending' check(status in ('pending','confirmed','failed')),
 confirmed_at timestamptz, effective_at timestamptz,
 attempts int not null default 0, last_checked timestamptz,
 reason text check(reason in ('retry','expired','mismatch')),
 email_state text check(email_state in ('queued','sending','accepted','simulated','unknown')),
 email_attempts int not null default 0,
 first_attempt_at timestamptz, last_attempt_at timestamptz,
 check(email_state is null or (kind='cancel' and status='confirmed')),
 check((status='confirmed')=(confirmed_at is not null and effective_at is not null))
);
create unique index billing_one_pending on public.billing_requests(user_id) where status='pending';
create index billing_receipt on public.billing_requests(user_id,requested_at desc);
create index billing_retry on public.billing_requests(mode,expected_end) where status='pending';
create index billing_email on public.billing_requests(mode,last_attempt_at) where email_state in ('queued','sending');
alter table public.billing_requests enable row level security;
alter table public.billing_failures enable row level security;
revoke all on public.billing_requests,public.billing_failures from public,anon,authenticated,service_role;
grant select on public.billing_requests,public.billing_failures to service_role;

create function public.billing_limit(p_user uuid,p_action text,p_max integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_max is null or p_max<1 or length(p_action) not between 1 and 64 then return false; end if;
 insert into billing_private.limits as l values(p_user,p_action,date_trunc('minute',clock_timestamp()),1)
 on conflict(user_id,action) do update set
    hits=case when l.minute=excluded.minute then l.hits+1 else 1 end,
    minute=excluded.minute returning hits into n;
 return n<=p_max;
end $$;

-- Keys survive a network timeout and lease renewal. An open session must
-- always be checked with Stripe before creating its successor.
create function public.billing_checkout(p_user uuid,p_mode text,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.entitlements; c billing_private.checkouts; stamp timestamptz; client text:=p_input->>'customer';
begin
 if p_mode is null or p_mode not in ('test','live') then raise exception 'billing_mode'; end if;
 if p_action in ('checkout','delete') then
    insert into public.entitlements(user_id,stripe_mode) values(p_user,p_mode) on conflict do nothing;
 end if;
 select * into strict e from public.entitlements where user_id=p_user for update;
 if e.stripe_mode<>p_mode and e.customer_id is not null then raise exception 'billing_mode'; end if;
 select * into c from billing_private.checkouts where user_id=p_user for update;
 stamp=clock_timestamp();
 if p_action in ('checkout','delete') then
   if c.until_at>stamp then return null; end if;
   if p_action='checkout' and ((e.status is not null and e.status not in ('canceled','incomplete_expired'))
     or e.paid_until>stamp or (e.status is null and (e.cancel_at_period_end or e.cancel_at>stamp))) then return null; end if;
   update public.entitlements set stripe_mode=p_mode where user_id=p_user and stripe_mode<>p_mode;
   insert into billing_private.checkouts as q(user_id,lease,operation,until_at,placement)
    values(p_user,gen_random_uuid(),p_action,stamp+interval '90 seconds',p_input->>'context')
    on conflict(user_id) do update set lease=excluded.lease,operation=excluded.operation,until_at=excluded.until_at,
     placement=case when p_action='delete' then q.placement else excluded.placement end,
     attempt=case when q.created_at<=stamp-interval '1 hour' then excluded.attempt else q.attempt end,
     created_at=case when q.created_at<=stamp-interval '1 hour' then stamp else q.created_at end
    returning * into c;
   return jsonb_build_object('lease',c.lease,'customerId',e.customer_id,'key',c.attempt);
 end if;
 if c.lease is null or c.lease is distinct from (p_input->>'lease')::uuid then
   if p_action='release' then return null; end if;
   raise exception 'billing_lease';
 end if;
 if p_action='release' then
   update billing_private.checkouts set lease=null,until_at=null where user_id=p_user;
 elsif p_action='attach' and c.operation='checkout' and c.until_at>stamp and client ~ '^cus_[a-zA-Z0-9_-]+$'
    and (e.customer_id is null or e.customer_id=client) then
   update public.entitlements set customer_id=client where user_id=p_user;
 else raise exception 'billing_lease';
 end if;
 return null;
end $$;

-- The durable intent always precedes mutation. Neither local requests nor
-- an email delivery can change access. Only the authoritative sync can confirm.
create function public.billing_request(p_user uuid,p_mode text,p_kind text,p_subscription text,p_end timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.entitlements; r public.billing_requests;
begin
 select * into strict e from public.entitlements where user_id=p_user and stripe_mode=p_mode
   and customer_id is not null and subscription_id=p_subscription for update;
 select * into r from public.billing_requests where user_id=p_user and status='pending' for update;
 if found then
   if r.subscription_id=p_subscription and r.kind=p_kind and r.expected_end is not distinct from p_end then return to_jsonb(r); end if;
   raise exception 'billing_pending';
 end if;
 if p_kind not in ('cancel','reactivate') or (p_end is null and (p_kind<>'cancel' or (e.status not in ('past_due','unpaid') and coalesce(e.current_period_end,e.paid_until) is not null))) or
   (p_end is not null and p_end is distinct from e.current_period_end and p_end is distinct from e.cancel_at and p_end is distinct from e.paid_until)
   then raise exception 'billing_changed'; end if;
 if (e.cancel_at_period_end or e.cancel_at is not null or e.status='canceled')=(p_kind='cancel') then
   select * into r from public.billing_requests where user_id=p_user and subscription_id=p_subscription
     and kind=p_kind and status='confirmed' and expected_end is not distinct from p_end order by requested_at desc limit 1;
   if found then return to_jsonb(r); end if;
   raise exception 'billing_changed';
 end if;
 if e.status in ('canceled','incomplete_expired') or (p_kind='reactivate' and p_end<=now()) then
   raise exception 'billing_ended';
 end if;
 insert into public.billing_requests(user_id,mode,customer_id,subscription_id,kind,expected_end)
   values(p_user,p_mode,e.customer_id,p_subscription,p_kind,p_end) returning * into r;
 return to_jsonb(r);
end $$;

create function public.billing_followup(p_id uuid,p_action text,p_state text default null,p_attempt integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.billing_requests; stamp timestamptz;
begin
 select * into strict r from public.billing_requests where id=p_id for update;
 stamp=clock_timestamp();
 if p_action='check' and p_state in ('retry','mismatch','expired') then
   update public.billing_requests set reason=p_state,last_checked=stamp,attempts=attempts+1,
     status=case when p_state='retry' then 'pending' else 'failed' end where id=p_id and status='pending';
 elsif p_action='claim' then
   if r.email_state is null or r.email_state not in ('queued','sending')
      or (r.email_state='sending' and r.last_attempt_at>stamp-interval '5 minutes') then return null; end if;
   if r.email_attempts>=5 or r.first_attempt_at<=stamp-interval '23 hours' then
     update public.billing_requests set email_state='unknown' where id=p_id;
     return null;
   end if;
   update public.billing_requests set email_state='sending',email_attempts=email_attempts+1,
     first_attempt_at=coalesce(first_attempt_at,stamp),last_attempt_at=stamp where id=p_id returning * into r;
   return to_jsonb(r);
 elsif p_action='finish' and p_state in ('queued','unknown','accepted','simulated') then
   update public.billing_requests set email_state=case when p_state='queued' and email_attempts>=5 then 'unknown' else p_state end
     where id=p_id and email_attempts=p_attempt and email_state='sending' and (mode='test' or p_state<>'simulated');
 else raise exception 'billing_action';
 end if;
 return null;
end $$;

create function public.billing_failure(p_id text,p_type text,p_customer text,p_mode text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('stripe:'||p_id,0));
 if not exists(select from public.stripe_events where id=p_id) then
   insert into public.billing_failures(id,mode,user_id,event_type)
    select p_id,p_mode,user_id,p_type from public.entitlements
    where customer_id=p_customer and stripe_mode=p_mode
    on conflict(id) do update set failed_at=now();
 end if;
end $$;

create function public.billing_diagnostics(p_mode text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'lastSync',(select max(synced_at) from public.entitlements where stripe_mode=p_mode),
   'failures',(select count(*) from public.billing_failures where mode=p_mode),
   'pending',count(*) filter(where status='pending'),
   'urgent',count(*) filter(where status='pending' and (expected_end is null or expected_end<=now()+interval '72 hours')),
   'emails',count(*) filter(where email_state in ('queued','sending')),
   'unknown',count(*) filter(where email_state='unknown'))
 from public.billing_requests where mode=p_mode
$$;

-- A signed notification alone never grants access. The service re-reads
-- Stripe and submits exactly one snapshot for this customer's current revision.
create function public.sync_billing_state(
 p_id text,p_type text,p_customer text,p_revision integer,p_mode text,p_snapshot jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e public.entitlements;
 sub text:=p_snapshot->>'subscription_id'; inv text:=p_snapshot->>'invoice_id';
 price text:=p_snapshot->>'price_id'; new_status text:=p_snapshot->>'status';
 first_day timestamptz:=(p_snapshot->>'current_period_start')::timestamptz;
 last_day timestamptz:=(p_snapshot->>'current_period_end')::timestamptz;
 at_end boolean:=coalesce((p_snapshot->>'cancel_at_period_end')::boolean,false);
 ending timestamptz:=(p_snapshot->>'cancel_at')::timestamptz;
 effective timestamptz; paid_start timestamptz; paid_end timestamptz;
 pending public.billing_requests; placement_name text; cancelling boolean;
begin
 if p_mode is null or p_mode not in ('test','live') or p_mode is distinct from p_snapshot->>'mode'
    or length(p_id) not between 1 and 255 then raise exception 'billing_snapshot'; end if;
 perform pg_advisory_xact_lock(hashtextextended('stripe:'||p_id,0));
 select * into e from public.entitlements where customer_id=p_customer for update;
 if not found then return '{"result":"unknown"}'; end if;
 if e.stripe_mode<>p_mode then raise exception 'billing_mode'; end if;
 if exists(select from public.stripe_events where id=p_id) then
   if not exists(select from public.stripe_events where id=p_id and user_id=e.user_id and stripe_mode=p_mode) then
     raise exception 'billing_event_owner';
   end if;
   return '{"result":"duplicate"}';
 end if;
 if e.sync_revision is distinct from p_revision then return '{"result":"conflict"}'; end if;
 if new_status='active' then
   if nullif(inv,'') is null or nullif(price,'') is null or nullif(sub,'') is null
      or first_day is null or last_day is null or first_day>=last_day or last_day>first_day+interval '32 days'
      then raise exception 'billing_unpaid'; end if;
   if not exists(select from billing_private.periods where subscription=sub and user_id=e.user_id) then
     select placement into placement_name from billing_private.checkouts
       where user_id=e.user_id and created_at>=now()-interval '2 days';
   end if;
   insert into billing_private.periods values(p_mode,inv,e.user_id,sub,first_day,last_day)
     on conflict(mode,invoice) do nothing;
   if not exists(select from billing_private.periods where mode=p_mode and invoice=inv and user_id=e.user_id
      and subscription=sub and since=first_day and until_at=last_day) then raise exception 'billing_invoice_conflict'; end if;
   paid_start=first_day;
   paid_end=least(last_day,ending);
   if sub=e.subscription_id and e.paid_from>first_day then raise exception 'billing_stale'; end if;
 elsif new_status in ('past_due','unpaid') and sub=e.subscription_id then
   -- Failed renewal is not evidence that the prior paid period ended early.
   inv=e.invoice_id;
   paid_start=e.paid_from;
   paid_end=e.paid_until;
 else
   inv=null;
 end if;

 insert into public.stripe_events(id,user_id,event_type,stripe_mode) values(p_id,e.user_id,p_type,p_mode);
 update public.entitlements set subscription_id=sub,status=new_status,
   current_period_start=first_day,current_period_end=last_day,
   invoice_id=inv,price_id=price,cancel_at_period_end=at_end,cancel_at=ending,
   paid_from=paid_start,paid_until=paid_end,sync_revision=e.sync_revision+1,synced_at=now()
 where user_id=e.user_id;

 -- The outbox and the confirmed date commit together with the event. A
 -- webhook can win the race with a read-back without sending two emails.
 cancelling=at_end or ending is not null;
 effective=coalesce(ending,last_day);
 select * into pending from public.billing_requests where user_id=e.user_id and status='pending' for update;
 if pending.subscription_id=sub and effective is not null and
   ((pending.kind='cancel' and (cancelling or new_status='canceled')) or
    (pending.kind='reactivate' and not cancelling and new_status='active' and effective>now()
       and pending.expected_end=effective)) then
   update public.billing_requests set status='confirmed',confirmed_at=now(),effective_at=effective,
     email_state=case when kind='cancel' then 'queued' end,
     reason=null,attempts=attempts+1,last_checked=now() where id=pending.id;
 elsif cancelling and effective is not null and sub is not null and new_status<>'canceled'
    and (sub is distinct from e.subscription_id or not (e.cancel_at_period_end or e.cancel_at is not null)) then
   -- A scheduled cancellation initiated inside the customer portal.
   insert into public.billing_requests(user_id,mode,customer_id,subscription_id,kind,expected_end,
     status,confirmed_at,effective_at,email_state)
     values(e.user_id,p_mode,p_customer,sub,'cancel',effective,'confirmed',now(),effective,'queued');
 end if;
 delete from public.billing_failures where id=p_id and user_id=e.user_id;
 return jsonb_build_object('result','saved','activation',placement_name);
end $$;

-- Existing service clients can still acknowledge a legacy test event. They
-- cannot supply proof of a new payment or modify a verified subscription.
create or replace function public.sync_billing(
 p_id text,p_type text,p_customer text,p_revision integer,
 p_subscription text default null,p_status text default null,p_end timestamptz default null
) returns text language plpgsql security invoker set search_path='' as $$
begin
 if exists(select from public.entitlements where customer_id=p_customer
   and (stripe_mode<>'test' or paid_until is not null or invoice_id is not null)) then
   raise exception 'billing_snapshot_required';
 end if;
 return public.sync_billing_state(p_id,p_type,p_customer,p_revision,'test',
   jsonb_build_object('subscription_id',p_subscription,'current_period_end',p_end,'mode','test',
     'status',case when p_status='active' then 'incomplete' else p_status end))->>'result';
end $$;

revoke all on function public.sync_billing_state(text,text,text,int,text,jsonb),
 public.billing_checkout(uuid,text,text,jsonb), public.billing_limit(uuid,text,int),
 public.billing_request(uuid,text,text,text,timestamptz), public.billing_followup(uuid,text,text,int),
 public.billing_failure(text,text,text,text),public.billing_diagnostics(text)
 from public,anon,authenticated,service_role;
grant execute on function public.sync_billing_state(text,text,text,int,text,jsonb),
 public.billing_checkout(uuid,text,text,jsonb), public.billing_limit(uuid,text,int),
 public.billing_request(uuid,text,text,text,timestamptz), public.billing_followup(uuid,text,text,int),
 public.billing_failure(text,text,text,text),public.billing_diagnostics(text)
 to service_role;

-- Extend the push projection without copying its minimized profile query.
-- No Stripe references leave this function.
do $$
begin
 if to_regprocedure('public.push_facts(uuid,timestamptz)') is not null then
   alter function public.push_facts(uuid,timestamptz) set schema billing_private;
   revoke all on function billing_private.push_facts(uuid,timestamptz) from public,anon,authenticated,service_role;
   execute $def$
     create function public.push_facts(p_user uuid,p_now timestamptz) returns jsonb
      language sql stable security definer set search_path='' as $body$
       select jsonb_set(billing_private.push_facts(p_user,p_now),'{entitlement}',coalesce(
        (select jsonb_build_object('status',e.status,'current_period_end',e.current_period_end,'pilot',e.pilot,
          'stripe_mode',e.stripe_mode,'paid_until',e.paid_until,'paid_from',e.paid_from)
         from public.entitlements e where user_id=p_user),'null'::jsonb))
      $body$
   $def$;
   revoke all on function public.push_facts(uuid,timestamptz) from public,anon,authenticated,service_role;
   grant execute on function public.push_facts(uuid,timestamptz) to service_role;
 end if;
end $$;
