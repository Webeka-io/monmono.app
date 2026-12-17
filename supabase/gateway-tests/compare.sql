-- Métadonnées uniquement. Exécuter également avant ajout sur l'instance cible.
with tables as (
  select c.oid, n.nspname||'.'||c.relname as name, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where c.oid in ('paco_finance.calls'::regclass,'paco_finance.rates'::regclass,
    'billing_private.quota_operations'::regclass,'studio.paco_costs'::regclass,
    'profit_private.journal'::regclass)
)
select name,relrowsecurity as rls,
 (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull,',' order by a.attname))
 from pg_attribute a where a.attrelid=t.oid and a.attnum>0 and not a.attisdropped) as columns,
 (select md5(string_agg(pg_get_constraintdef(k.oid),',' order by pg_get_constraintdef(k.oid)))
 from pg_constraint k where k.conrelid=t.oid) as constraints,
 (select md5(string_agg(r||':'||has_table_privilege(r,t.oid,'select')||':'||has_table_privilege(r,t.oid,'insert,update,delete,truncate')
 ||':'||has_any_column_privilege(r,t.oid,'select,insert,update'),',' order by r))
 from unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) r) as grants,
 (select md5(prosrc) from pg_proc where oid='public.paco_cost_action(text,text,jsonb)'::regprocedure) as old_rpc
 from tables t order by name
