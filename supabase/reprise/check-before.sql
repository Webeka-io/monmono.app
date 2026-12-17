-- MonMono. Une ligne agrégée, aucune identité. Tout booléen doit être vrai.
with expected(signature, hash, server_only) as (values
  ('public.billing_checkout(uuid,text,text,jsonb)','725af711ceb8dddbb2e2e30a0766b4f5',true),
  ('public.sync_billing_state(text,text,text,int,text,jsonb)','da8c7e2269a45f9428f5c45f121c70f3',true),
  ('public.marketing_action(text,jsonb)','ea8658209f0b86576c91049b3d762a0f',true),
  ('public.paco_text_grant(uuid,int,int)','ecfa3b7c77b74c9b0c7c690d4d9bd975',true),
  ('public.quota_v2(uuid,jsonb)','efd97ab63ac9a7de6fb6562478bd9598',true),
  ('public.finish_quota_v2(uuid,boolean,int,int)','ec784561e1c4bd9ff84b53a1ef9b5943',true),
  ('public.voice_ledger(uuid,text,jsonb)','640e8fdcb841e80fb6675bb7ee827c89',true),
  ('billing_private.anniversary(timestamptz,timestamptz,timestamptz,timestamptz)','afda3c36d0d584b2abd9d55cc24d7b0d',false),
  ('billing_private.quota_balance(int,int,timestamptz)','bea1de4a840f21d0c7b3207b6a3222c6',false),
  ('billing_private.quota_engine(uuid,jsonb,timestamptz)','204af0366d071075f4aa6badd455b952',false),
  ('paco_voice.run(uuid,text,jsonb,timestamptz,boolean)','bba73713762605fca1c60c77ae85b142',false)
), actors as (
  select unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) as actor
)
select
  current_setting('server_version_num')::integer / 10000 = 17 as pg17,
  not exists (
    select from expected e cross join actors a left join pg_proc p on p.oid=to_regprocedure(e.signature)
    where md5(p.prosrc) is distinct from e.hash or p.prosecdef is distinct from e.server_only
      or not coalesce(p.proconfig @> array['search_path=""'],false)
      or has_function_privilege(a.actor,p.oid,'EXECUTE') is distinct from (e.server_only and actor='service_role')
  ) as eleven_functions_and_acl,
  not exists (
    select from unnest(array['billing_private.stripe_accounts','billing_private.acceptances','billing_private.finance_sync','billing_private.sales',
      'billing_private.finance_events','marketing_private.attribution']) t where to_regclass(t) is not null
  ) and to_regnamespace('profit_private') is null and to_regnamespace('paco_finance') is null
    and to_regprocedure('marketing_private.marketing_action(text,jsonb)') is null
    and to_regprocedure('public.invoice_book(text,jsonb)') is null
    and to_regprocedure('public.paco_cost_action(text,text,jsonb)') is null
    and to_regprocedure('public.contract_action(text,text,jsonb)') is null as objects_absent,
  not exists(select from pg_attribute where not attisdropped and
    ((attrelid='billing_private.checkouts'::regclass and attname='offer_code') or
     (attrelid='marketing_private.contexts'::regclass and attname='amount')))
    and (select string_agg(attname,',' order by attnum) from pg_attribute where
      attrelid='public.entitlements'::regclass and attnum>0 and not attisdropped)
    = 'user_id,pilot,pilot_since,customer_id,subscription_id,status,current_period_end,sync_revision,stripe_mode,current_period_start,cancel_at_period_end,cancel_at,price_id,invoice_id,paid_from,paid_until,synced_at'
    as columns_ok,
  has_table_privilege('authenticated','public.entitlements','SELECT')
    and not exists(select from unnest(array['anon','authenticated']) r where
        has_any_column_privilege(r,'public.entitlements','INSERT,UPDATE')
        or has_table_privilege(r,'public.entitlements','DELETE,TRUNCATE'))
    and (select count(*) from pg_policy where polrelid='public.entitlements'::regclass and polcmd in ('r','*'))=1
    and not has_table_privilege('anon','public.entitlements','SELECT')
    and not exists(select from pg_attribute where attrelid='public.entitlements'::regclass and attnum>0 and attacl is not null)
    and (select relrowsecurity from pg_class where oid='public.entitlements'::regclass)
    and exists(select from pg_policy where polrelid='public.entitlements'::regclass
      and polname='entitlements_read' and pg_get_expr(polqual,polrelid)='(( SELECT auth.uid() AS uid) = user_id)')
    as entitlement_rls,
  not exists(select from public.entitlements where subscription_id is not null or customer_id is not null or status is not null or paid_from is not null or paid_until is not null)
    and not exists(select from billing_private.checkouts)
    and not exists(select from billing_private.periods)
    and not exists(select from public.billing_requests where status='pending')
    and not exists(select from marketing_private.contexts where session_key is not null)
    as no_billing_backfill,
  exists(select from pg_constraint where conrelid='paco_voice.credits'::regclass and conname='credits_check'
    and md5(pg_get_constraintdef(oid))='0b2cb7cb535592be9081fe90b2954a1a' and convalidated)
    and not exists(select from paco_voice.credits where tier='pilot')
    and not exists(select from paco_voice.calls where state<>'settled') as voice_ready,
  not exists(select from pg_index where indrelid in ('billing_private.quota_operations'::regclass,'public.quotas'::regclass)
    and not indisvalid)
    and to_regclass('billing_private.quota_operations_period') is not null
    and to_regclass('public.quotas_key_history') is not null
    and not exists(select from billing_private.quota_operations o join public.quotas q using(id) where q.success is null)
    as text_ready,
  (select count(*) from billing_private.quota_operations) as operations,
  (select sum(text_usd_micros) from billing_private.quota_operations where mode='live') as recorded_micros,
  (select hits from studio.paco_limits where key='coach:v1:openai') as grant_micros;
