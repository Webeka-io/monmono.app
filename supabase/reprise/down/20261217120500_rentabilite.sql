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
lock table profit_private.journal, profit_private.scenarios in access exclusive mode;
do $guard$
begin
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('profit_private.read_records(uuid,text)'))
    is distinct from '2c8ff183042f6ad74bba74de1664cfc6' then
    raise exception 'monmono_drift_read_records';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('profit_private.write_records(uuid,text,jsonb)'))
    is distinct from 'a3321c634f88815042ad72889a2c46c2' then
    raise exception 'monmono_drift_write_records';
  end if;
  if (select md5(prosrc) from pg_proc where oid=to_regprocedure('profit_private.participation(uuid,timestamptz,timestamptz)'))
    is distinct from '3bf0d8dcca3e5c5c1d427f5b33bcc7a2' then
    raise exception 'monmono_drift_participation';
  end if;
  if exists(select from profit_private.journal)
    or exists(select from profit_private.scenarios) then
    raise exception 'monmono_keep_data';
  end if;
end $guard$;
drop function profit_private.read_records(uuid,text);
drop function profit_private.write_records(uuid,text,jsonb);
drop function profit_private.participation(uuid,timestamptz,timestamptz);
drop table profit_private.journal, profit_private.scenarios;
drop schema profit_private;
