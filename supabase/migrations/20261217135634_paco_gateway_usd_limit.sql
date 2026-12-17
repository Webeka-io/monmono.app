-- Plafond élève autorisé : 15 USD par mois de Paris, tests compris.
-- Garder 0,05 USD pour les contrôles isolés hors de la base réelle.
-- La RPC conserve en parallèle ses vérifications de tarifs et de plafonds EUR.
do $migration$
begin
  set local lock_timeout = '3s';
  if (select md5(prosrc) from pg_proc where oid = to_regprocedure('public.paco_gateway_action(text,text,jsonb)'))
     is distinct from 'ff64a61045124daf3a30ab66aa9501ef' then
    raise exception 'paco_gateway_reservation_drift';
  end if;
  create function paco_finance.limit_gateway_usd() returns trigger
  language plpgsql set search_path = '' as $limit$
  declare
    month_start timestamp := date_trunc('month',new.at_time at time zone 'Europe/Paris');
    held numeric;
  begin
    -- Même verrou que reserve, settle et reconcile. La somme couvre également
    -- les autres portefeuilles élève live et les requêtes en cours.
    if current_setting('transaction_isolation') not in ('read committed','read uncommitted') then
      raise exception 'gateway_requires_fresh_snapshot';
    end if;
    perform pg_advisory_xact_lock(9240027,810);
    select coalesce(sum(case
      when c.confirmed_usd is not null and c.byok is false
        then ceil(c.confirmed_usd * 1000000)
      else greatest(c.provider_limit,ceil(c.estimated_usd * 1000000),ceil(c.confirmed_usd * 1000000))
    end),0) into held from paco_finance.calls c
    where c.mode='live' and c.transport='gateway' and c.technical<>'unsent'
      and c.at_time>=month_start at time zone 'Europe/Paris'
      and c.at_time<(month_start+interval '1 month') at time zone 'Europe/Paris';
    if held + new.provider_limit > 14950000 then
      raise exception 'paco_gateway_usd_limit' using errcode='23514';
    end if;
    return new;
  end
  $limit$;
  revoke all on function paco_finance.limit_gateway_usd() from public,anon,authenticated,service_role;
  create trigger paco_gateway_usd_limit before insert on paco_finance.calls
    for each row when (new.mode='live' and new.transport='gateway')
    execute function paco_finance.limit_gateway_usd();
end
$migration$;
