-- Après les cinq lots uniquement. Lecture seule et agrégats à comparer à check-before.sql.
with expected(signature, hash, allowed) as (values
  ('public.billing_checkout(uuid,text,text,jsonb)','079c376a9d06697c069e76941f0db17f','service_role'),
  ('public.sync_billing_state(text,text,text,int,text,jsonb)','74d35516eb5c0eb48f3a652864a816de','service_role'),
  ('paco_voice.run(uuid,text,jsonb,timestamptz,boolean)','b62e83a11f36040522e02b89da614e25','none'),
  ('public.marketing_action(text,jsonb)','bdb406947b1971151cf20653002f025c','service_role'),
  ('public.invoice_book(text,jsonb)','0a781e19452cd506e7e7780714079099','service_role'),
  ('public.paco_cost_action(text,text,jsonb)','e4285e9662d8ff39f8b1dbd4a03e894d','service_role'),
  ('public.contract_action(text,text,jsonb)','4700f60d433a0be785ead6bf4ee01bfa','service_role'),
  ('profit_private.read_records(uuid,text)','2c8ff183042f6ad74bba74de1664cfc6','paco_admin'),
  ('profit_private.write_records(uuid,text,jsonb)','a3321c634f88815042ad72889a2c46c2','paco_admin'),
  ('profit_private.participation(uuid,timestamptz,timestamptz)','3bf0d8dcca3e5c5c1d427f5b33bcc7a2','paco_admin'),
  ('marketing_private.marketing_action(text,jsonb)','ea8658209f0b86576c91049b3d762a0f','none'),
  ('public.paco_text_grant(uuid,int,int)','ecfa3b7c77b74c9b0c7c690d4d9bd975','service_role'),
  ('billing_private.quota_engine(uuid,jsonb,timestamptz)','204af0366d071075f4aa6badd455b952','none'),
  ('public.quota_v2(uuid,jsonb)','efd97ab63ac9a7de6fb6562478bd9598','service_role'),
  ('public.finish_quota_v2(uuid,boolean,int,int)','ec784561e1c4bd9ff84b53a1ef9b5943','service_role')
), actors as (
  select unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) as actor
), private_tables as (
  select unnest(array[
    'billing_private.stripe_accounts',
    'billing_private.acceptances',
    'billing_private.finance_events',
    'billing_private.sales',
    'billing_private.finance_sync',
    'marketing_private.attribution',
    'paco_finance.history',
    'paco_finance.withdrawals',
    'paco_finance.alerts',
    'paco_finance.calls',
    'paco_finance.rates',
    'profit_private.journal',
    'profit_private.scenarios'
  ]) as tab
)
select not exists (
    select from expected e cross join actors a left join pg_proc p on p.oid=to_regprocedure(e.signature)
     where md5(p.prosrc) is distinct from e.hash
       or p.prosecdef is distinct from (e.signature not like 'billing_private.%' and e.signature not like 'paco_voice.%')
       or not coalesce(p.proconfig @> array['search_path=""'],false)
       or has_function_privilege(a.actor,p.oid,'EXECUTE') is distinct from (e.allowed=a.actor)
  ) as functions_and_acl,
  not exists (
    select from private_tables t cross join actors a left join pg_class c on c.oid=to_regclass(t.tab)
    where c.relrowsecurity is not true or c.relkind<>'r'
      or has_table_privilege(a.actor,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      or has_any_column_privilege(a.actor,c.oid,'SELECT,INSERT,UPDATE')
  ) as thirteen_private_tables,
  not exists (
    select from actors a cross join unnest(array['paco_finance','profit_private','billing_private','marketing_private','paco_voice']) s
    where has_schema_privilege(a.actor,s,'USAGE') is distinct from (s='profit_private' and a.actor='paco_admin')
  ) as private_schemas,
  not exists(select from pg_publication_tables p join private_tables t on t.tab=p.schemaname||'.'||p.tablename
    where pubname='supabase_realtime') as no_publication,
  exists(select from pg_constraint where conrelid='paco_voice.credits'::regclass
    and conname='voice_credit_scope' and convalidated) as voice_ready,
  (select count(*)=5 from pg_attribute where not attisdropped and
    ((attrelid='billing_private.checkouts'::regclass and attname='offer_code') or
     (attrelid='marketing_private.contexts'::regclass and attname='amount') or
     (attrelid='billing_private.stripe_accounts'::regclass and attname='stripe_account') or
     (attrelid='public.entitlements'::regclass and attname in ('offer_code','billing_anchor'))))
    and not exists(select from pg_attribute where attrelid='public.entitlements'::regclass
        and attname='stripe_account' and not attisdropped)
    and has_table_privilege('authenticated','public.entitlements','SELECT')
    and has_column_privilege('authenticated','public.entitlements','offer_code','SELECT')
    and has_column_privilege('authenticated','public.entitlements','billing_anchor','SELECT')
    and (select relrowsecurity from pg_class where oid='public.entitlements'::regclass)
    as five_columns_and_acl,
  not exists(select from billing_private.stripe_accounts)
    and not exists(select from billing_private.acceptances)
    and not exists(select from billing_private.sales)
    and not exists(select from paco_finance.rates)
    and not exists(select from paco_finance.calls)
    and not exists(select from profit_private.journal)
    as no_financial_activity,
  (select count(*) from billing_private.quota_operations) as operations,
  (select sum(text_usd_micros) from billing_private.quota_operations where mode='live') as recorded_micros,
  (select hits from studio.paco_limits where key='coach:v1:openai') as grant_micros;
