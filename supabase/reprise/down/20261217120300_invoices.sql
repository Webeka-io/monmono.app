-- Retour ciblé en ordre inverse. Refuser toute perte de données.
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
lock table marketing_private.contexts, billing_private.finance_events, billing_private.sales, billing_private.finance_sync, marketing_private.attribution in access exclusive mode;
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
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('marketing_private.marketing_action(text,jsonb)'))
    is distinct from 'ea8658209f0b86576c91049b3d762a0f' then
    raise exception 'monmono_drift_marketing_action';
  end if;
  if exists(select from billing_private.finance_events)
    or exists(select from billing_private.sales)
    or exists(select from billing_private.finance_sync)
    or exists(select from marketing_private.attribution)
    or exists(select from marketing_private.contexts where amount is not null or session_key is not null) then
    raise exception 'monmono_keep_data';
  end if;
  if to_regnamespace('paco_finance') is not null then
    raise exception 'monmono_reverse_order';
  end if;
end $guard$;

drop function public.invoice_book(text,jsonb);
drop function public.marketing_action(text,jsonb);
alter function marketing_private.marketing_action(text,jsonb) set schema public;
revoke all on function public.marketing_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.marketing_action(text,jsonb) to service_role;
alter table marketing_private.contexts drop column amount;
drop table billing_private.finance_events, billing_private.sales, billing_private.finance_sync, marketing_private.attribution;
do $guard$
begin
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
end $guard$;
