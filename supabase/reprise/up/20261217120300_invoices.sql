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
lock table marketing_private.contexts in access exclusive mode;
do $guard$
begin
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('paco_voice.run(uuid,text,jsonb,timestamptz,boolean)'))
    is distinct from 'b62e83a11f36040522e02b89da614e25' then
    raise exception 'monmono_drift_run';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.marketing_action(text,jsonb)'))
    is distinct from 'ea8658209f0b86576c91049b3d762a0f' then
    raise exception 'monmono_drift_marketing_action';
  end if;
  if exists (
    select from pg_proc p cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where p.oid in (
      'public.marketing_action(text,jsonb)'::regprocedure
    ) and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'],false)
      or has_function_privilege(r, p.oid, 'EXECUTE') is distinct from (r='service_role'))
  ) then
    raise exception 'monmono_unsafe_function';
  end if;
  if exists(select from marketing_private.contexts where session_key is not null) then
    raise exception 'monmono_keep_data';
  end if;
  if to_regprocedure('marketing_private.marketing_action(text,jsonb)') is not null then
    raise exception 'monmono_private_action_exists';
  end if;
end $guard$;
-- Only server-verified Mon Mono invoices enter this historical ledger.
-- Deliberately independent of auth.users so closing an account preserves receipts.
create table billing_private.finance_sync (
 mode text not null check(mode in ('test','live')),
 account text not null check(account ~ '^acct_[a-zA-Z0-9_]+$'),
 customer text not null check(customer ~ '^cus_[a-zA-Z0-9_-]+$'),
 owner text not null check(owner ~ '^[0-9a-f]{64}$'),
 marker text not null check(marker ~ '^[0-9a-f]{64}$'),
 revision bigint not null default 0,
 checked_at timestamptz,
 primary key(mode,account,customer)
);
create table billing_private.sales (
 mode text not null, account text not null, customer text not null,
 owner text not null check(owner ~ '^[0-9a-f]{64}$'),
 subscription text not null check(subscription ~ '^sub_[a-zA-Z0-9_-]+$'),
 invoice text not null check(invoice ~ '^in_[a-zA-Z0-9_-]+$'),
 charge text not null check(charge ~ '^ch_[a-zA-Z0-9_-]+$'),
 captured_at timestamptz not null, service_until timestamptz not null,
 gross integer not null check(gross>0),
 fact jsonb not null check(jsonb_typeof(fact)='object'),
 alert boolean not null,
 updated_at timestamptz not null default clock_timestamp(),
 primary key(mode,account,invoice), unique(mode,account,charge),
 foreign key(mode,account,customer) references billing_private.finance_sync
);
create index sales_period on billing_private.sales(mode,account,captured_at,service_until);
create index sales_owner on billing_private.sales(mode,account,owner,captured_at);
create index sales_customer on billing_private.sales(mode,account,customer);
-- A notification and a sale are separate units. A replay after a successful
-- rights sync and an interrupted financial sync must still repair the latter.
create table billing_private.finance_events (
 mode text not null check(mode in ('test','live')), account text not null,
 event_id text not null check(event_id ~ '^evt_[a-zA-Z0-9_-]+$'),
 customer_hash text not null check(customer_hash ~ '^[0-9a-f]{64}$'),
 received timestamptz not null default clock_timestamp(),
 reconciled timestamptz,
 primary key(mode,account,event_id)
);
create index finance_pending on billing_private.finance_events(mode,account,customer_hash) where reconciled is null;
alter table billing_private.sales enable row level security;
alter table billing_private.finance_sync enable row level security;
alter table billing_private.finance_events enable row level security;
revoke all on billing_private.sales,billing_private.finance_sync,billing_private.finance_events
 from public,anon,authenticated,service_role;

-- Advertising is opt-in. The short-lived click attribution is separate from
-- proof of payment and disappears on withdrawal, expiry or account deletion.
create table marketing_private.attribution (
 invoice_hash text primary key check(invoice_hash ~ '^[0-9a-f]{64}$'),
 ref text not null references marketing_private.choices(ref) on delete cascade
);
alter table marketing_private.attribution enable row level security;
create index attribution_ref on marketing_private.attribution(ref);
revoke all on marketing_private.attribution from public,anon,authenticated,service_role;

-- Preserve the existing queue, revocation and leasing code. Previously queued
-- checkouts were strictly limited to the launch monthly amount.
alter table marketing_private.contexts add column amount integer check(amount in (999,2499,3999));
-- Aucune session historique à valoriser. La précondition refuse toute ambiguïté.
alter function public.marketing_action(text,jsonb) set schema marketing_private;
revoke all on function marketing_private.marketing_action(text,jsonb) from public,anon,authenticated,service_role;
create function public.marketing_action(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 result jsonb; cents integer; ctx marketing_private.contexts;
begin
 if p_action in ('checkout','subscribe') then
   cents=(p_input->>'amount')::integer;
   if cents is null or cents not in (999,2499,3999) then
     perform marketing_private.count_result('server','skipped','invalid_amount');
     return '{}';
   end if;
 end if;
 if p_action='subscribe' then
   select * into ctx from marketing_private.contexts c where c.session_key=p_input->>'session'
     and c.owner=(p_input->>'user')::uuid and c.amount=cents;
   if not found then return '{}'; end if;
 end if;
 result=marketing_private.marketing_action(p_action,p_input);
 if p_action='checkout' then
   update marketing_private.contexts set amount=cents where session_key=p_input->>'session'
      and owner=(p_input->>'user')::uuid and amount is null;
 elsif p_action='claim' and result->>'event_name' in ('Subscribe','InitiateCheckout') then
   select c.amount into cents from marketing_private.queue q
     join marketing_private.contexts c on c.id=q.context_id
     where q.id=(result->>'id')::uuid and q.lease=(result->>'lease')::uuid;
   result=result || jsonb_build_object('amount',cents);
 elsif p_action='subscribe' and ctx.fbc is not null then
   insert into marketing_private.attribution(invoice_hash,ref)
   select encode(sha256(convert_to(e.invoice_id,'UTF8')),'hex'),ctx.ref
   from public.entitlements e join marketing_private.queue q on q.context_id=ctx.id and q.event_name='Subscribe'
   where e.user_id=ctx.owner and e.stripe_mode='live' and e.invoice_id=p_input->>'invoice'
     and q.event_time=(p_input->>'paid_at')::timestamptz
   on conflict do nothing;
 end if;
 return result;
end $$;
revoke all on function public.marketing_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.marketing_action(text,jsonb) to service_role;

create function public.invoice_book(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 env text:=p_input->>'mode'; acct text:=p_input->>'account';
 cust text:=p_input->>'customer'; ev text:=p_input->>'event';
 cursor_after text:=coalesce(p_input->>'after',''); stamp timestamptz:=clock_timestamp();
 ident text; tag text; digest text; rev bigint; prior billing_private.finance_events;
 result jsonb; entry jsonb; fact jsonb; count_changed integer:=0;
begin
 if env is null or env not in ('test','live') or acct is null or acct !~ '^acct_[a-zA-Z0-9_]{1,128}$'
    or jsonb_typeof(p_input)<>'object' or octet_length(p_input::text)>4000000
 then raise exception 'finance_scope'; end if;
 if p_action='facts' then
   select jsonb_build_object(
     'invoices',coalesce(jsonb_agg(f.payload order by f.invoice),'[]'::jsonb),
     'next',case when count(*)=500 then max(f.invoice) end)
   into result from (
     select s.invoice, s.fact || jsonb_build_object('channel',case when a.ref is not null then 'meta' end) payload
     from billing_private.sales s
     left join marketing_private.attribution t on s.mode='live'
       and t.invoice_hash=encode(sha256(convert_to(s.invoice,'UTF8')),'hex')
     left join marketing_private.choices a on a.ref=t.ref and a.choice='accepted'
       and a.expires_at>stamp and a.version=2
     where s.mode=env and s.account=acct and s.invoice>cursor_after
     order by s.invoice limit 500
   ) f;
   return result || jsonb_build_object(
     'lastSync',(select max(checked_at) from billing_private.finance_sync where mode=env and account=acct),
     'coverageStart',case when not exists(
         select from public.entitlements e where e.stripe_mode=env and e.customer_id is not null
           and exists(select from billing_private.stripe_accounts a
             where a.user_id=e.user_id and a.mode=env and a.stripe_account=acct)
           and not exists(select from billing_private.finance_sync f where f.mode=env and f.account=acct
             and f.customer=e.customer_id and f.checked_at is not null)
       ) then (select min(captured_at) from billing_private.sales where mode=env and account=acct) end,
     'pending',(select count(*) from billing_private.finance_events where mode=env and account=acct and reconciled is null),
     'alerts',(select count(*) from billing_private.sales where mode=env and account=acct and alert));
 elsif p_action='targets' then
   -- The continuation token never exposes a Stripe ID or a student UUID.
   select coalesce(jsonb_agg(t order by t.token),'[]'::jsonb) into result from (
     select c.customer,encode(sha256(convert_to(c.customer,'UTF8')),'hex') as token from (
       select e.customer_id as customer from public.entitlements e where e.stripe_mode=env
         and exists(select from billing_private.stripe_accounts a
           where a.user_id=e.user_id and a.mode=env and a.stripe_account=acct) and e.customer_id is not null
       union
       select f.customer from billing_private.finance_sync f where f.mode=env and f.account=acct
     ) c where encode(sha256(convert_to(c.customer,'UTF8')),'hex')>cursor_after order by token limit 6
   ) t;
   return result;
 end if;
 if p_action not in ('load','peek','save') or cust is null or cust !~ '^cus_[a-zA-Z0-9_-]{1,128}$'
 then raise exception 'finance_input'; end if;
 digest=encode(sha256(convert_to(cust,'UTF8')),'hex');
 if p_action<>'peek' then
   perform pg_advisory_xact_lock(hashtextextended('ledger:'||env||':'||acct||':'||cust,0));
 end if;
 if ev is not null and p_action<>'peek' then
   insert into billing_private.finance_events(mode,account,customer_hash,event_id)
     values(env,acct,digest,ev) on conflict do nothing;
   select * into strict prior from billing_private.finance_events
      where mode=env and account=acct and event_id=ev;
   if prior.customer_hash<>digest then raise exception 'finance_collision'; end if;
   if prior.reconciled is not null then return '{"duplicate":true}'; end if;
 end if;
 select encode(sha256(convert_to('monmono:finance:v1:'||e.user_id::text,'UTF8')),'hex'),
        encode(sha256(convert_to('monmono-'||env||'-v2:'||e.user_id::text,'UTF8')),'hex')
   into ident,tag from public.entitlements e
   where e.stripe_mode=env and e.customer_id=cust and exists(select from billing_private.stripe_accounts a
           where a.user_id=e.user_id and a.mode=env and a.stripe_account=acct);
 if ident is null then
   select owner,marker into ident,tag from billing_private.finance_sync
      where mode=env and account=acct and customer=cust;
 end if;
 if ident is null then return '{"pending":true}'; end if;
 if p_action='load' then
   insert into billing_private.finance_sync(mode,account,customer,owner,marker) values(env,acct,cust,ident,tag)
     on conflict do nothing;
 end if;
 select revision into rev from billing_private.finance_sync
    where mode=env and account=acct and customer=cust and owner=ident and marker=tag;
 if p_action in ('peek','load') then
   if rev is null and p_action='load' then raise exception 'finance_owner'; end if;
   return jsonb_build_object('owner',ident,'marker',tag,'revision',coalesce(rev,0),'at',stamp,
      'existing',coalesce((select jsonb_agg(s.fact order by s.invoice) from billing_private.sales s
         where s.mode=env and s.account=acct and s.customer=cust and s.owner=ident),'[]'::jsonb));
 end if;
 if rev is null or rev is distinct from (p_input->>'revision')::bigint then return '{"conflict":true}'; end if;
 if jsonb_typeof(p_input->'sales') is distinct from 'array' then raise exception 'finance_facts'; end if;
 for entry in select * from jsonb_array_elements(p_input->'sales') loop
   fact=entry->'fact';
   if jsonb_typeof(fact) is distinct from 'object' or (fact->>'account') is distinct from ident
     or (fact->>'offer') not in ('premium_1m','premium_3m','premium_6m')
     or (fact->>'start')::timestamptz >= (fact->>'end')::timestamptz
   then raise exception 'finance_invalid'; end if;
   insert into billing_private.sales as s
     (mode,account,customer,owner,subscription,invoice,charge,captured_at,service_until,gross,fact,alert)
   values (env,acct,cust,ident,fact->>'subscription',fact->>'id',entry->>'charge',
     (fact->>'at')::timestamptz,(fact->>'end')::timestamptz,(fact->>'gross')::integer,fact,(entry->>'alert')::boolean)
   on conflict(mode,account,invoice) do update set
     fact=excluded.fact,alert=excluded.alert,updated_at=stamp
   where s.owner=excluded.owner and s.customer=excluded.customer and s.charge=excluded.charge
     and s.gross=excluded.gross and s.subscription=excluded.subscription and s.captured_at=excluded.captured_at;
   if not found then raise exception 'finance_conflicting_sale'; end if;
   count_changed=count_changed+1;
 end loop;
 update billing_private.finance_sync set checked_at=stamp,revision=revision+1
    where mode=env and account=acct and customer=cust;
 -- Include out-of-order notifications that arrived before this read, never
 -- mark events received during a network call as reconciled.
 update billing_private.finance_events set reconciled=stamp
   where mode=env and account=acct and customer_hash=digest
   and reconciled is null and (event_id=ev or received<=(p_input->>'at')::timestamptz);
 return jsonb_build_object('count',count_changed);
end $$;
revoke all on function public.invoice_book(text,jsonb) from public,anon,authenticated;
grant execute on function public.invoice_book(text,jsonb) to service_role;
do $guard$
begin
  if exists (
    select from pg_class c cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where c.oid in (
      'billing_private.finance_events'::regclass,
      'billing_private.sales'::regclass,
      'billing_private.finance_sync'::regclass,
      'marketing_private.attribution'::regclass
    ) and (not c.relrowsecurity or has_table_privilege(r, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      or has_any_column_privilege(r, c.oid, 'SELECT,INSERT,UPDATE'))
  ) then
    raise exception 'monmono_unsafe_table';
  end if;
  if exists (
    select from pg_proc p cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r
    where p.oid in (
      'public.marketing_action(text,jsonb)'::regprocedure,
      'public.invoice_book(text,jsonb)'::regprocedure
    ) and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'],false)
      or has_function_privilege(r, p.oid, 'EXECUTE') is distinct from (r='service_role'))
  ) then
    raise exception 'monmono_unsafe_function';
  end if;
end $guard$;
