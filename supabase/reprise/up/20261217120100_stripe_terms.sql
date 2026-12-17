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
lock table public.entitlements, billing_private.checkouts in access exclusive mode;
do $guard$
begin
  if (select string_agg(attname,',' order by attnum) from pg_attribute
    where attrelid='public.entitlements'::regclass and attnum>0 and not attisdropped)
    is distinct from 'user_id,pilot,pilot_since,customer_id,subscription_id,status,current_period_end,sync_revision,stripe_mode,current_period_start,cancel_at_period_end,cancel_at,price_id,invoice_id,paid_from,paid_until,synced_at'
    or not has_table_privilege('authenticated','public.entitlements','SELECT')
    or exists(select from unnest(array['anon','authenticated']) r where
         has_any_column_privilege(r,'public.entitlements','INSERT,UPDATE')
         or has_table_privilege(r,'public.entitlements','DELETE,TRUNCATE'))
    or (select count(*) from pg_policy where polrelid='public.entitlements'::regclass and polcmd in ('r','*'))<>1
    or has_table_privilege('anon','public.entitlements','SELECT')
    or exists(select from pg_attribute where attrelid='public.entitlements'::regclass and attnum>0 and attacl is not null)
    or not (select relrowsecurity from pg_class where oid='public.entitlements'::regclass)
    or not exists(select from pg_policy where polrelid='public.entitlements'::regclass
      and polname='entitlements_read' and pg_get_expr(polqual,polrelid)='(( SELECT auth.uid() AS uid) = user_id)') then
    raise exception 'monmono_rights_changed';
  end if;
  if exists(select from public.entitlements where subscription_id is not null or customer_id is not null or status is not null or paid_from is not null or paid_until is not null)
    or exists(select from billing_private.checkouts)
    or exists(select from billing_private.periods)
    or exists(select from public.billing_requests where status='pending') then
    raise exception 'monmono_keep_data';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.billing_checkout(uuid,text,text,jsonb)'))
    is distinct from '725af711ceb8dddbb2e2e30a0766b4f5' then
    raise exception 'monmono_drift_billing_checkout';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.sync_billing_state(text,text,text,int,text,jsonb)'))
    is distinct from 'da8c7e2269a45f9428f5c45f121c70f3' then
    raise exception 'monmono_drift_sync_billing_state';
  end if;
  if exists (
    select from pg_proc p cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where p.oid in (
      'public.billing_checkout(uuid,text,text,jsonb)'::regprocedure,
      'public.sync_billing_state(text,text,text,int,text,jsonb)'::regprocedure
    ) and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'],false)
      or has_function_privilege(r, p.oid, 'EXECUTE') is distinct from (r='service_role'))
  ) then
    raise exception 'monmono_unsafe_function';
  end if;
end $guard$;
alter table public.entitlements
  add column offer_code text check(offer_code in ('premium_1m','premium_3m','premium_6m')),
  add column billing_anchor timestamptz;
-- L'export élève déployé utilise SELECT *. Ne jamais ajouter le compte marchand
-- aux droits publics. Un compte est lié sous verrou sur la ligne de droits.
create table billing_private.stripe_accounts (
  user_id uuid primary key references public.entitlements(user_id) on delete cascade,
  mode text not null check(mode in ('test','live')),
  stripe_account text not null check(stripe_account ~ '^acct_[a-zA-Z0-9]+$')
);
alter table billing_private.stripe_accounts enable row level security;
revoke all on billing_private.stripe_accounts from public,anon,authenticated,service_role,paco_admin,paco_make,paco_worker;
alter table billing_private.checkouts
  add column offer_code text check(offer_code in ('premium_1m','premium_3m','premium_6m'));

-- Immutable evidence of the final checkout confirmation. A request alone
-- never creates an entitlement. The customer key is kept by Stripe.
create table billing_private.acceptances (
  attempt uuid primary key,
  mode text not null check(mode in ('test','live')),
  account text not null check(account ~ '^acct_[a-zA-Z0-9]+$'),
  student uuid references auth.users(id) on delete set null,
  offer_code text not null check(offer_code in ('premium_1m','premium_3m','premium_6m')),
  terms text not null check(terms ~ '^[a-zA-Z0-9_.-]{1,64}$'),
  confirmed_at timestamptz not null default clock_timestamp()
);
create index acceptance_owner on billing_private.acceptances(student,mode,confirmed_at);
alter table billing_private.acceptances enable row level security;
revoke all on billing_private.acceptances from public,anon,authenticated,service_role;

-- Keys survive a network timeout and lease renewal. An open session must
-- always be checked with Stripe before creating its successor.
create or replace function public.billing_checkout(p_user uuid,p_mode text,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare e public.entitlements; c billing_private.checkouts; stamp timestamptz; client text:=p_input->>'customer';
 offer text:=coalesce(p_input->>'offer','premium_1m');
 account_id text:=p_input->>'account';
 contract text:=p_input->>'terms';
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
   if p_action='checkout' then
     if offer not in ('premium_1m','premium_3m','premium_6m')
       or (p_mode='live' and (contract is null or account_id is null))
       or exists(select from billing_private.stripe_accounts a where a.user_id=p_user
           and (a.mode<>p_mode or a.stripe_account is distinct from account_id))
       then raise exception 'billing_contract'; end if;
     -- A pending provider request could already have created a Checkout
     -- session even when the response was lost. Keep the same offer during
     -- the session window, including after the short lease expires.
     if c.offer_code<>offer and c.created_at>stamp-interval '24 hours' then
       raise exception 'billing_offer_pending';
     end if;
   end if;
   if p_action='checkout' and ((e.status is not null and e.status not in ('canceled','incomplete_expired'))
     or e.paid_until>stamp or (e.status is null and (e.cancel_at_period_end or e.cancel_at>stamp))) then return null; end if;
   update public.entitlements set stripe_mode=p_mode where user_id=p_user and stripe_mode<>p_mode;
   insert into billing_private.checkouts as q(user_id,lease,operation,until_at,placement,offer_code)
    values(p_user,gen_random_uuid(),p_action,stamp+interval '90 seconds',p_input->>'context',case when p_action='checkout' then offer end)
    on conflict(user_id) do update set lease=excluded.lease,operation=excluded.operation,until_at=excluded.until_at,
     offer_code=case when p_action='delete' then q.offer_code else excluded.offer_code end,
     placement=case when p_action='delete' then q.placement else excluded.placement end,
     attempt=case when p_action='checkout' and (q.offer_code is null or q.created_at<=stamp-interval '24 hours') then excluded.attempt else q.attempt end,
     created_at=case when p_action='checkout' and (q.offer_code is null or q.created_at<=stamp-interval '24 hours') then stamp else q.created_at end
    returning * into c;
   if p_action='checkout' then
     if account_id is not null then
       insert into billing_private.stripe_accounts(user_id,mode,stripe_account)
         values(p_user,p_mode,account_id) on conflict(user_id) do nothing;
       if not exists(select from billing_private.stripe_accounts where user_id=p_user
          and mode=p_mode and stripe_account=account_id) then raise exception 'billing_contract'; end if;
     end if;
     if contract is not null then
       insert into billing_private.acceptances(attempt,mode,account,student,offer_code,terms)
         values(c.attempt,p_mode,account_id,p_user,offer,contract) on conflict do nothing;
       if not exists(select from billing_private.acceptances a where a.attempt=c.attempt and a.mode=p_mode
         and a.student=p_user and a.account=account_id and a.offer_code=offer and a.terms=contract)
         then raise exception 'billing_terms_changed'; end if;
     end if;
   end if;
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

-- A signed notification alone never grants access. The service re-reads
-- Stripe and submits exactly one snapshot for this customer's current revision.
create or replace function public.sync_billing_state(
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
 code text:=coalesce(p_snapshot->>'offer_code','premium_1m');
 anchor_at timestamptz:=(p_snapshot->>'billing_anchor')::timestamptz;
 account_id text:=p_snapshot->>'stripe_account';
 reversed boolean:=coalesce((p_snapshot->>'reversed')::boolean,false);
 removed boolean:=coalesce((p_snapshot->>'customer_deleted')::boolean,false);
 pending public.billing_requests; placement_name text; cancelling boolean;
begin
 if p_mode is null or p_mode not in ('test','live') or p_mode is distinct from p_snapshot->>'mode'
    or length(p_id) not between 1 and 255 then raise exception 'billing_snapshot'; end if;
 perform pg_advisory_xact_lock(hashtextextended('stripe:'||p_id,0));
 select * into e from public.entitlements where customer_id=p_customer for update;
 if not found then return '{"result":"unknown"}'; end if;
 if e.stripe_mode<>p_mode or (p_mode='live' and account_id is null)
    or exists(select from billing_private.stripe_accounts a where a.user_id=e.user_id
      and (a.mode<>p_mode or a.stripe_account is distinct from account_id))
    or (account_id is not null and not exists(select from billing_private.stripe_accounts a
      where a.user_id=e.user_id and a.mode=p_mode and a.stripe_account=account_id))
    then raise exception 'billing_mode'; end if;
 if exists(select from public.stripe_events where id=p_id) then
   if not exists(select from public.stripe_events where id=p_id and user_id=e.user_id and stripe_mode=p_mode) then
     raise exception 'billing_event_owner';
   end if;
   return '{"result":"duplicate"}';
 end if;
 if e.sync_revision is distinct from p_revision then return '{"result":"conflict"}'; end if;
 if code not in ('premium_1m','premium_3m','premium_6m') or
   (removed and (new_status is distinct from 'canceled' or sub is not null)) or
   (reversed and (new_status is distinct from 'past_due' or inv is not null)) then raise exception 'billing_contract'; end if;
 if e.subscription_id=sub and e.offer_code is not null and e.offer_code<>code then
   raise exception 'billing_offer_changed';
 end if;
 if new_status='active' then
   if nullif(inv,'') is null or nullif(price,'') is null or nullif(sub,'') is null
      or first_day is null or last_day is null or first_day>=last_day or
      (code='premium_1m' and last_day>first_day+interval '32 days') or
      (code='premium_3m' and last_day-first_day not between interval '89 days' and interval '92 days') or
      (code='premium_6m' and last_day-first_day not between interval '181 days' and interval '184 days')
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
 elsif new_status in ('past_due','unpaid') and sub=e.subscription_id and not reversed then
   -- Failed renewal is not evidence that the prior paid period ended early.
   inv=e.invoice_id;
   paid_start=e.paid_from;
   paid_end=e.paid_until;
 else
   inv=null;
 end if;

 insert into public.stripe_events(id,user_id,event_type,stripe_mode) values(p_id,e.user_id,p_type,p_mode);
 update public.entitlements set subscription_id=sub,status=new_status,
   customer_id=case when removed then null else e.customer_id end,
   offer_code=case when sub is not null then code end,
   billing_anchor=case when sub is not null then coalesce(anchor_at,
       case when sub=e.subscription_id then e.billing_anchor end,first_day) end,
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


-- Preserve the existing signatures, SQL grants and legacy monthly test path.
revoke all on function public.sync_billing_state(text,text,text,int,text,jsonb),
 public.billing_checkout(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.sync_billing_state(text,text,text,int,text,jsonb),
 public.billing_checkout(uuid,text,text,jsonb) to service_role;
do $guard$
begin
  if exists(select from pg_attribute where attrelid='public.entitlements'::regclass
      and attname='stripe_account' and not attisdropped)
    or not has_table_privilege('authenticated','public.entitlements','SELECT')
    or not (select relrowsecurity from pg_class where oid='billing_private.stripe_accounts'::regclass) then
    raise exception 'monmono_stripe_account_access';
  end if;
  if exists (
    select from pg_class c cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where c.oid in (
      'billing_private.stripe_accounts'::regclass,
      'billing_private.acceptances'::regclass
    ) and (not c.relrowsecurity or has_table_privilege(r, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      or has_any_column_privilege(r, c.oid, 'SELECT,INSERT,UPDATE'))
  ) then
    raise exception 'monmono_unsafe_table';
  end if;
  if exists (
    select from pg_proc p cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where p.oid in (
      'public.billing_checkout(uuid,text,text,jsonb)'::regprocedure,
      'public.sync_billing_state(text,text,text,int,text,jsonb)'::regprocedure
    ) and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'],false)
      or has_function_privilege(r, p.oid, 'EXECUTE') is distinct from (r='service_role'))
  ) then
    raise exception 'monmono_unsafe_function';
  end if;
end $guard$;
