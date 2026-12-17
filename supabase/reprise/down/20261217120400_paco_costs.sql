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
lock table paco_finance.history, paco_finance.withdrawals, paco_finance.alerts, paco_finance.calls, paco_finance.rates in access exclusive mode;
do $guard$
begin
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.paco_cost_action(text,text,jsonb)'))
    is distinct from 'e4285e9662d8ff39f8b1dbd4a03e894d' then
    raise exception 'monmono_drift_paco_cost_action';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.contract_action(text,text,jsonb)'))
    is distinct from '4700f60d433a0be785ead6bf4ee01bfa' then
    raise exception 'monmono_drift_contract_action';
  end if;
  if to_regnamespace('profit_private') is not null then
    raise exception 'monmono_reverse_order';
  end if;
  if exists(select from paco_finance.history)
    or exists(select from paco_finance.withdrawals)
    or exists(select from paco_finance.alerts)
    or exists(select from paco_finance.calls)
    or exists(select from paco_finance.rates) then
    raise exception 'monmono_keep_data';
  end if;
end $guard$;
drop function public.paco_cost_action(text,text,jsonb);
drop function public.contract_action(text,text,jsonb);
drop table paco_finance.history, paco_finance.withdrawals, paco_finance.alerts, paco_finance.calls, paco_finance.rates;
drop schema paco_finance;
