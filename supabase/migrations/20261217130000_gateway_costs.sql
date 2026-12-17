-- Mon Mono. Exécuter tout ce fichier dans une seule transaction après comparaison du catalogue.
-- Ni écriture dans les quotas ni conversion des crédits directs en financement Gateway.
-- Une seule instruction pour les clients qui fractionnent les scripts SQL.
-- Le verrou protège aussi la vérification initiale des droits et des objets.
do $monmono_gateway_migration$
begin
set local lock_timeout = '3s';
set local statement_timeout = '30s';
set local search_path = pg_catalog, public;
lock table paco_finance.calls, paco_finance.rates in access exclusive mode;
do $guard$
begin
  if (select md5(prosrc) from pg_proc where oid = to_regprocedure('public.paco_cost_action(text,text,jsonb)'))
     is distinct from 'e4285e9662d8ff39f8b1dbd4a03e894d' then
    raise exception 'gateway_legacy_rpc_drift';
  end if;
  if to_regclass('billing_private.quota_operations') is null or to_regclass('profit_private.journal') is null
     or to_regprocedure('public.paco_gateway_action(text,text,jsonb)') is not null then
    raise exception 'gateway_schema_drift';
  end if;
  if exists (
    select from pg_class c cross join unnest(array['anon','authenticated','service_role','paco_worker','paco_make','paco_admin']) role_name
    where c.oid in ('paco_finance.calls'::regclass, 'paco_finance.rates'::regclass)
      and (not c.relrowsecurity or has_schema_privilege(role_name,'paco_finance','USAGE')
        or has_table_privilege(role_name,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
        or has_any_column_privilege(role_name,c.oid,'SELECT,INSERT,UPDATE'))
  ) then raise exception 'gateway_unsafe_privileges'; end if;
end
$guard$;

-- Les colonnes entières historiques restent exclusivement celles des anciens tarifs.
-- Les tarifs Gateway sont des USD par unité, le change en EUR pour un USD.
alter table paco_finance.rates
  add column transport text not null default 'direct' check (transport in ('direct','gateway')),
  add column gateway_scope text,
  add column gateway_model text,
  add column gateway_step text,
  add column approval_digest bytea,
  add column service_tier text,
  add column usd_to_eur numeric(20,12),
  add column fx_source text,
  add column max_usd numeric(20,12),
  add column usd_input numeric(20,12),
  add column usd_cached numeric(20,12),
  add column usd_output numeric(20,12),
  add column usd_second numeric(20,12),
  add column usd_character numeric(20,12),
  add column minimum_ms integer,
  add column increment_ms integer,
  alter column fx drop not null,
  alter column input_price drop not null,
  alter column cached_price drop not null,
  alter column output_price drop not null,
  alter column audio_price drop not null,
  alter column transcript_price drop not null,
  alter column credit_price drop not null,
  alter column covered drop not null,
  drop constraint rates_mode_effective_key,
  add constraint rate_shape check (
    case when transport='direct' then
      num_nonnulls(fx,input_price,cached_price,output_price,audio_price,transcript_price,credit_price,covered)=8
      and gateway_scope is null
    else
      num_nonnulls(fx,input_price,cached_price,output_price,audio_price,transcript_price,credit_price,covered)=0
      and num_nonnulls(gateway_scope,gateway_model,gateway_step,service_tier,max_usd)=5
      and gateway_scope ~ '^[a-z][a-z0-9-]{2,62}$' and right(gateway_scope,5)='-'||mode
      and gateway_scope not like '%-worker-%' and service_tier='standard'
      and max_usd>0 and max_usd<=10
      and ((usd_to_eur is null and fx_source is null)
           or (usd_to_eur is not null and usd_to_eur>0 and usd_to_eur<=2 and fx_source is not null))
      and case gateway_step
        when 'text' then gateway_model='openai/gpt-4.1-mini'
          and num_nonnulls(usd_input,usd_cached,usd_output)=3 and usd_input>0
          and usd_cached between 0 and usd_input and usd_output>0
        when 'transcription' then gateway_model='openai/gpt-transcribe'
          and num_nonnulls(usd_second,minimum_ms,increment_ms)=3 and usd_second>0
          and minimum_ms between 0 and 90000 and increment_ms between 1 and 90000
        when 'speech' then gateway_model='elevenlabs/eleven-flash-v2.5'
          and usd_character is not null and usd_character>0
        else false end
    end
  );
create unique index rates_direct_version on paco_finance.rates(mode,effective) where transport='direct';
create unique index rates_gateway_version on paco_finance.rates
  (mode,gateway_scope,gateway_step,gateway_model,service_tier,effective desc) where transport='gateway';

alter table paco_finance.calls
  drop constraint calls_vendor_check,
  drop constraint calls_model_check,
  drop constraint calls_currency_check,
  drop constraint calls_mode_actor_hash_operation_model_key,
  add column transport text not null default 'direct' check (transport in ('direct','gateway')),
  add column gateway_scope text,
  add column step text check (step in ('text','transcription','speech')),
  add column step_index smallint check (step_index between 1 and 8),
  add column attempt smallint check (attempt between 1 and 8),
  add column service_tier text,
  add column offer_code text check (offer_code in ('premium_1m','premium_3m','premium_6m')),
  add column subscription_status text,
  add column voice_session uuid,
  add column session_seconds integer check (session_seconds>=0),
  add column max_input integer,
  add column max_output integer,
  add column generation_id text check (generation_id ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{3,159}$'),
  add column bound_at timestamptz,
  add column provider text,
  add column served_model text,
  add column technical text not null default 'unknown'
      check (technical in ('reserved','success','failed','aborted','unknown','unsent')),
  add column outcome text not null default 'unknown'
      check (outcome in ('unknown','accepted','rejected','aborted')),
  add column billed_ms integer,
  add column characters integer,
  add column credits integer,
  add column reasoning_tokens integer,
  add column tools_count integer,
  add column estimated_usd numeric(30,15),
  add column confirmed_usd numeric(30,15),
  add column upstream_usd numeric(30,15),
  add column byok boolean,
  add column settled_at timestamptz,
  add column settlement_digest bytea,
  add column lease uuid,
  add column lease_until timestamptz,
  add column lease_owner uuid,
  add column tries smallint not null default 0 check (tries between 0 and 8),
  add column retry_at timestamptz,
  add column last_reason text,
  add constraint call_transport_shape check (
    case when transport='direct' then
      vendor in ('openai','elevenlabs') and currency in ('USD','credits')
      and model in ('gpt-4.1-mini','gpt-4o-mini-transcribe','eleven_flash_v2_5')
      and gateway_scope is null and generation_id is null
    else
      vendor='gateway' and currency='USD' and num_nonnulls(gateway_scope,step,step_index,attempt,service_tier)=5
      and gateway_scope ~ '^[a-z][a-z0-9-]{2,62}$' and right(gateway_scope,5)='-'||mode
      and gateway_scope not like '%-worker-%' and service_tier='standard'
      and (voice_session is not null)=(feature='voice')
      and model in ('openai/gpt-4.1-mini','openai/gpt-transcribe','elevenlabs/eleven-flash-v2.5')
    end
  );
create unique index calls_direct_uniq on paco_finance.calls(mode,actor_hash,operation,model)
  where transport='direct';
-- Une autre clé, un modèle différent ou une rotation de portefeuille ne permettent
-- pas de réexpédier une tentative déjà engagée.
create unique index calls_gateway_attempt on paco_finance.calls(mode,actor_hash,operation,step,step_index,attempt)
  where transport='gateway';
create unique index calls_gateway_receipt on paco_finance.calls(mode,gateway_scope,generation_id)
  where generation_id is not null;
create index calls_report_page on paco_finance.calls(mode,at_time,id);
create index calls_actor_period on paco_finance.calls(mode,actor_hash,at_time);
create index calls_operation_order on paco_finance.calls(mode,actor_hash,operation,at_time,id);
create index calls_gateway_queue on paco_finance.calls(mode,gateway_scope,id,retry_at)
  where generation_id is not null and reconciled_at is null and tries<8;
create index calls_session on paco_finance.calls(voice_session,at_time,id) where voice_session is not null;

-- Journal de correction, sans corps de requête ni identifiant externe.
create table paco_finance.gateway_changes (
  id bigint generated always as identity primary key,
  call_id uuid not null references paco_finance.calls,
  changed_at timestamptz not null default clock_timestamp(),
  actor uuid not null,
  action text not null check (action in ('retry','reconcile','correction')),
  reason text not null check (reason in ('missing','rate_limit','transient','invalid','unauthorized',
    'generation','byok','adjustment','provider_adjustment','duplicate_charge')),
  prior bigint, actual bigint, prior_usd numeric(30,15), actual_usd numeric(30,15),
  lease uuid not null unique,
  request_digest bytea not null
);
alter table paco_finance.gateway_changes enable row level security;
revoke all on paco_finance.gateway_changes from public,anon,authenticated,service_role,paco_admin,paco_make,paco_worker;
create index gateway_change_time on paco_finance.gateway_changes(changed_at desc,id desc);

-- L'ancienne RPC doit continuer à accepter les appels déjà engagés. Son crédit
-- direct, sa date d'expiration et ses compteurs restent inchangés. Le garde
-- au début du lot verrouille la version exacte avant cette adaptation ciblée.
do $legacy$
declare
  body text;
begin
  select prosrc into strict body from pg_proc where oid='public.paco_cost_action(text,text,jsonb)'::regprocedure;
  body := replace(body, 'from paco_finance.rates where mode=p_mode',
                        'from paco_finance.rates where transport=''direct'' and mode=p_mode');
  body := replace(body, 'from paco_finance.rates e where mode=p_mode',
                        'from paco_finance.rates e where transport=''direct'' and mode=p_mode');
  body := replace(body, 'from paco_finance.rates k where mode=p_mode',
                        'from paco_finance.rates k where transport=''direct'' and mode=p_mode');
  body := replace(body, 'max_units:=(j->>''max'')::int;', $check$
    if exists(select from paco_finance.calls a where a.transport='gateway' and a.mode=p_mode
         and a.actor_hash=encode(sha256(convert_to('monmono:finance:v1:'||uid::text,'UTF8')),'hex')
         and a.operation=(j->>'operation')::uuid)
      then return '{"ok":false,"reason":"duplicate"}'; end if;
    max_units:=(j->>'max')::int;$check$);
  body := replace(body, 'from paco_finance.calls where id=(j->>''id'')::uuid and mode=p_mode',
                        'from paco_finance.calls where transport=''direct'' and id=(j->>''id'')::uuid and mode=p_mode');
  -- En cas de retour à la version précédente, ne pas sous-évaluer le disponible.
  body := replace(body, 'sum(coalesce(actual,estimated,provision))',
    'sum(case when transport=''gateway'' and (actual is null or byok is true) then greatest(estimated,actual,provision) else coalesce(actual,estimated,provision) end)');
  execute format('create or replace function public.paco_cost_action(p_mode text,p_action text,p_input jsonb)
    returns jsonb language plpgsql security definer set search_path='''' as %L',body);
end
$legacy$;

-- Le temps de session vient du registre vocal et non de la longueur d'entrée du
-- transcripteur. On le conserve une fois, même après purge des sessions vocales.
create function paco_finance.keep_voice_seconds() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update paco_finance.calls set session_seconds=new.charged
  where id=(select c.id from paco_finance.calls c where c.voice_session=new.id order by c.at_time,c.id limit 1);
  return new;
end $$;
revoke all on function paco_finance.keep_voice_seconds() from public,anon,authenticated,service_role,paco_admin,paco_worker,paco_make;
create trigger gateway_session_seconds after update of charged on paco_voice.calls
  for each row when (new.charged is not null and old.charged is null)
  execute function paco_finance.keep_voice_seconds();

create function paco_finance.gateway_rate(r paco_finance.rates) returns jsonb
language sql stable set search_path='' as $$
  select case when r.transport='gateway' then jsonb_strip_nulls(jsonb_build_object(
    'id',r.id,'scope',r.gateway_scope,'model',r.gateway_model,'step',r.gateway_step,
    'source',r.source,'effective',r.effective,'fx',r.usd_to_eur::text,'fxSource',r.fx_source,
    'maxUsd',r.max_usd::text,'serviceTier',r.service_tier,'input',r.usd_input::text,
    'cached',r.usd_cached::text,'output',r.usd_output::text,'second',r.usd_second::text,
    'character',r.usd_character::text,'minimumMs',r.minimum_ms,'incrementMs',r.increment_ms))
    else jsonb_build_object('id',r.id,'source',r.source,'effective',r.effective,
      'fx',(r.fx::numeric/1000000)::text,'fxSource',null,
      'input',(r.input_price::numeric/1000000000000)::text,
      'cached',(r.cached_price::numeric/1000000000000)::text,
      'output',(r.output_price::numeric/1000000000000)::text,
      'audio',(r.audio_price::numeric/1000000000000)::text,
      'transcript',(r.transcript_price::numeric/1000000000000)::text,
      'creditEur',(r.credit_price::numeric/1000000)::text) end
$$;

-- Plafond prudent tant que la génération ou sa part BYOK n'est pas soldée.
-- La provision n'entre jamais dans la somme des dépenses constatées.
create function paco_finance.exposure(c paco_finance.calls) returns bigint
language sql immutable set search_path='' as $$
  select case when c.transport='direct' then coalesce(c.actual,c.estimated,c.provision)
      when c.actual is not null and c.byok is not true then c.actual
      else greatest(c.provision,c.estimated,c.actual) end
$$;

create function paco_finance.round_audio(duration_ms integer, minimum_ms integer, increment_ms integer)
returns numeric language sql immutable strict set search_path='' as $$
  select ceil(greatest(duration_ms,minimum_ms)::numeric/increment_ms)*increment_ms/1000
$$;

-- Un seul balayage de la période, tous portefeuilles confondus. L'enveloppe
-- globale est la somme des trois postes et n'est jamais créditée séparément.
create function paco_finance.monthly_commitments(env text, first_day date)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_object_agg(bucket,cost),'{}')||jsonb_build_object('global',coalesce(sum(cost),0))
  from (
    select c.bucket,sum(paco_finance.exposure(c)) as cost from paco_finance.calls c
    where c.mode=env and c.at_time>=first_day::timestamp at time zone 'Europe/Paris'
      and c.at_time<(first_day+interval '1 month') at time zone 'Europe/Paris'
    group by c.bucket
  ) balances
$$;

-- Page stable par date de service. Les indicateurs de plafonds sont calculés
-- sur les opérations concernées en une passe, sans RPC par élève.
create function paco_finance.gateway_report(env text, from_at timestamptz, to_at timestamptz, skip_rows integer)
returns jsonb language sql stable set search_path='' as $$
  with page as materialized (
    select a.*,paco_finance.exposure(a) as held from paco_finance.calls a
     where a.mode=env and a.at_time>=from_at and a.at_time<to_at
     order by a.at_time,a.id limit 1000 offset skip_rows
  ), limits as (
    select p.id, coalesce(
      count(*) filter(where x.created_at>=q.window_start and (q.window_end is null or x.created_at<q.window_end))>=q.month_cap
      or count(*)>=q.lifetime_cap or
      count(*) filter(where (x.created_at at time zone 'Europe/Paris')::date =
        (p.at_time at time zone 'Europe/Paris')::date)>=q.day_cap, false) as capped
    from page p
    join billing_private.quota_operations q on q.id=p.operation and q.mode=env
    join public.quotas u on u.id=q.id
    join public.quotas x on x.user_id=u.user_id and x.feature=u.feature and x.success
      and (q.lifetime_cap is not null or
        (x.created_at>=least(q.window_start,date_trunc('day',p.at_time,'Europe/Paris'))
          and x.created_at<greatest(coalesce(q.window_end,'infinity'),
            ((p.at_time at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris')))
    join billing_private.quota_operations z on z.id=x.id and z.tier=q.tier and z.mode=q.mode
    where p.feature<>'voice'
    group by p.id,p.at_time,q.month_cap,q.lifetime_cap,q.day_cap,q.window_start,q.window_end
  )
  select coalesce(jsonb_agg(
    jsonb_build_object('id',a.id,'at',a.at_time,'account',a.actor_hash,
      'plan',case when a.tier='trial' then 'free' else a.tier end,
      'tier',a.tier,'offer',a.offer_code,'subscriptionStatus',a.subscription_status,
      'feature',a.feature,'operation',a.operation,'bucket',a.bucket,
      'step',coalesce(a.step,case when a.vendor='elevenlabs' then 'speech'
          when a.model='gpt-4o-mini-transcribe' then 'transcription' else 'text' end),
      'stepIndex',coalesce(a.step_index,1),'attempt',coalesce(a.attempt,1),'transport',a.transport,'scope',a.gateway_scope,
      'model',a.model,'provider',case when a.transport='direct' then a.vendor else a.provider end,
      'servedModel',a.served_model,'serviceTier',a.service_tier,
      'technical',a.technical,'outcome',a.outcome,'session',a.voice_session,
      'sessionSeconds',a.session_seconds,
      'units',case when a.feature='voice' then coalesce(a.session_seconds,0)
        when exists(select from paco_finance.calls prior
          where prior.mode=a.mode and prior.actor_hash=a.actor_hash and prior.operation=a.operation
            and (prior.at_time,prior.id)<(a.at_time,a.id)) then 0 else 1 end,
      'capped',l.capped)
    || jsonb_build_object(
      'provision',a.provision,'estimated',a.estimated,'actual',a.actual,
      'pending',greatest(0,a.held-coalesce(a.actual,a.estimated,0)),
      'usd',coalesce(a.confirmed_usd,a.estimated_usd)::text,'byok',a.byok,
      'upstreamUsd',a.upstream_usd::text,'reconciledAt',a.reconciled_at,
      'micros',coalesce(a.actual,a.estimated),
      'state',case when a.byok or (a.confirmed_usd is not null and a.actual is null) then 'incomplete'
         when a.actual is not null then 'actual' when a.estimated is not null then 'estimated' else 'incomplete' end,
      'input',a.input_tokens,'cached',a.cached_tokens,'output',a.output_tokens,
      'reasoning',a.reasoning_tokens,'durationMs',a.duration_ms,'billedMs',a.billed_ms,
      'characters',a.characters,'credits',coalesce(a.credits,a.units),'tools',a.tools_count,
      'rate',paco_finance.gateway_rate(r))
      order by a.at_time,a.id),'[]'::jsonb)
  from page a join paco_finance.rates r on r.id=a.rate left join limits l on l.id=a.id
$$;

-- Lectures par lots. La lecture préparatoire ne prend aucun bail. Une confirmation
-- peut limiter ses baux aux seules lignes dont l'aperçu a été présenté.
create function paco_finance.gateway_queue(env text, wallet text, actor_id uuid, take_lease boolean, j jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  batch_size integer := coalesce((j->>'limit')::int,10);
  marker uuid := (j->>'cursor')::uuid;
  stamp timestamptz := clock_timestamp();
  from_at timestamptz := coalesce((j->>'from')::timestamptz, '-infinity');
  to_at timestamptz := coalesce((j->>'to')::timestamptz, 'infinity');
  chosen uuid[];
  rows_out jsonb;
  ids uuid[];
begin
  if batch_size not between 1 and 50 or from_at>=to_at then raise exception 'invalid_batch'; end if;
  if j ? 'ids' then
    if jsonb_typeof(j->'ids')<>'array' or jsonb_array_length(j->'ids') not between 1 and batch_size then
      raise exception 'invalid_batch';
    end if;
    chosen := array(select value::uuid from jsonb_array_elements_text(j->'ids'));
  end if;
  -- Pour une prise de bail, le verrou transactionnel de la RPC rend la sélection
  -- atomique. Le réseau n'est consulté qu'après validation de la transaction.
  ids := array(select c.id from paco_finance.calls c
      where c.mode=env and c.gateway_scope=wallet and c.generation_id is not null
        and c.reconciled_at is null and c.tries<8 and c.retry_at<=stamp
        and (c.lease_until is null or c.lease_until<=stamp)
        and c.at_time>=from_at and c.at_time<to_at
        and (marker is null or c.id>marker) and (chosen is null or c.id=any(chosen))
      order by c.id limit batch_size);
  if take_lease then
    update paco_finance.calls c set lease=gen_random_uuid(), lease_owner=actor_id,
        lease_until=stamp+interval '3 minutes', tries=c.tries+1
      where c.id=any(ids);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'at',c.at_time,'scope',c.gateway_scope,
      'operation',c.operation,'model',c.model,'step',c.step,'generationId',c.generation_id,
      'tries',c.tries,'fx',r.usd_to_eur::text,'estimated',c.estimated,'provision',c.provision,
      'lease',case when take_lease then c.lease end) order by c.id),'[]'::jsonb)
    into rows_out from paco_finance.calls c join paco_finance.rates r on r.id=c.rate
    where c.id=any(ids);
  return jsonb_build_object('items',rows_out,'cursor',case when cardinality(ids)=batch_size then ids[batch_size] end);
end $$;

create function public.paco_gateway_action(p_mode text,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $rpc$
declare
  j jsonb := p_input;
  wallet text := j->>'scope';
  learner_id uuid;
  who uuid;
  t timestamptz;
  month_date date;
  starts timestamptz;
  ends timestamptz;
  op uuid;
  session_id uuid;
  tier_name text := j->>'tier';
  feature_name text := j->>'feature';
  task text := j->>'step';
  model_name text := j->>'model';
  bucket_name text := j->>'bucket';
  actor_key text;
  offer_name text;
  sub_status text;
  col text;
  r paco_finance.rates;
  c paco_finance.calls;
  rates jsonb;
  max_in int;
  max_out int;
  measured int;
  chars int;
  step_num int;
  attempt_num int;
  expected numeric;
  held bigint;
  cap bigint;
  committed bigint;
  caps jsonb := j->'caps';
  balances jsonb;
  flags jsonb := '{}';
  valid_from timestamptz;
  gen text := j->>'generationId';
  token_in int;
  token_out int;
  cached_count int;
  thinking int;
  billed int;
  tools int;
  byok_value boolean;
  digest bytea;
  estimate numeric;
  confirmed numeric;
  reference_usd numeric;
  prior_amount bigint;
  prior_usd numeric;
  why text;
  reservation uuid;
  outcome_name text := j->>'outcome';
  status_name text := j->>'technical';
  provider_name text := lower(j->>'provider');
  served text := j->>'servedModel';
  report_result jsonb;
  total_unknown bigint;
begin
  if coalesce(nullif(current_setting('role', true),'none'),session_user) not in ('service_role','postgres','supabase_admin')
    then raise insufficient_privilege; end if;
  if p_mode is null or p_mode not in ('test','live') or p_action is null
     or jsonb_typeof(j) is distinct from 'object' or octet_length(j::text)>16384 then
    raise exception 'gateway_scope';
  end if;
  if p_action not in ('report','coverage') and
    (wallet is null or (not (wallet='disabled' and p_action in ('dashboard','history','rates','available'))
      and (wallet !~ '^[a-z][a-z0-9-]{2,62}$' or right(wallet,5)<>'-'||p_mode or wallet like '%-worker-%')))
    then raise exception 'gateway_identity'; end if;
  if p_action in ('dashboard','price','pending','claim','history','reconcile','retry','correction','report','coverage') then
    who := (j->>'user')::uuid;
    if not exists (select from studio.studio_members m where m.user_id=who and m.role='admin')
      then raise exception 'admin_required'; end if;
  end if;
  -- Même verrou court que la version historique, pour tous les portefeuilles
  -- d'un environnement. Le calcul du disponible voit les validations antérieures.
  if p_action in ('reserve','settle','bind','result','price','claim','reconcile','retry','correction') then
    if current_setting('transaction_isolation') not in ('read committed','read uncommitted')
      then raise exception 'gateway_requires_fresh_snapshot'; end if;
    perform pg_advisory_xact_lock(9240027,case when p_mode='live' then 810 else 811 end);
  end if;
  t := clock_timestamp();
  month_date := date_trunc('month',t at time zone 'Europe/Paris')::date;
  starts := month_date::timestamp at time zone 'Europe/Paris';
  ends := (month_date+interval '1 month') at time zone 'Europe/Paris';

  if p_action='report' then
    starts := (j->>'from')::timestamptz;
    ends := (j->>'to')::timestamptz;
    if starts is null or ends is null or not isfinite(starts) or not isfinite(ends) or starts>=ends
        or coalesce((j->>'offset')::int,0)<0 then raise exception 'invalid_period'; end if;
    return paco_finance.gateway_report(p_mode,starts,ends,coalesce((j->>'offset')::int,0));
  end if;
  if p_action='coverage' then
    -- Première preuve du transport, jamais la borne de la requête. Le dernier
    -- usage pédagogique sans ligne comptable interrompt la couverture historique.
    select min(a.at_time),max(a.reconciled_at),count(*) filter(
      where coalesce(a.actual,a.estimated) is null or a.byok)
      into starts,ends,total_unknown from paco_finance.calls a where a.mode=p_mode and a.transport='gateway';
    select max(q.created_at) into valid_from
      from billing_private.quota_operations b join public.quotas q on q.id=b.id
     where b.mode=p_mode and q.success and q.feature in ('chat','analysis','audio')
       and not exists (select from paco_finance.calls a where a.mode=p_mode and a.operation=b.id
         and a.actor_hash=encode(sha256(convert_to('monmono:finance:v1:'||q.user_id::text,'UTF8')),'hex'));
    return jsonb_build_object('costCoverageStart',case when starts is not null
      then greatest(starts,valid_from+interval '1 microsecond') end,
      'lastReconciliation',ends,'missing',total_unknown);
  end if;
  if p_action='history' then
    select coalesce(jsonb_agg(to_jsonb(k)),'[]') into report_result from (
      select h.changed_at as at,h.action,h.reason,h.prior,h.actual from paco_finance.gateway_changes h
       join paco_finance.calls a on a.id=h.call_id
       where a.mode=p_mode and a.gateway_scope=wallet order by h.changed_at desc,h.id desc limit 20
    ) k;
    return report_result;
  end if;
  if p_action in ('pending','claim') then
    return paco_finance.gateway_queue(p_mode,wallet,who,p_action='claim',j);
  end if;

  if p_action='price' then
    reservation := coalesce((j->>'version')::uuid,gen_random_uuid());
    digest := sha256(convert_to((j-'caps')::text,'UTF8'));
    select * into r from paco_finance.rates a where a.id=reservation;
    if found then
      if r.mode<>p_mode or r.gateway_scope is distinct from wallet or r.actor<>who
         or r.approval_digest is distinct from digest then raise exception 'rate_conflict'; end if;
      return jsonb_build_object('ok',true,'id',r.id);
    end if;
    valid_from := (j->>'effective')::timestamptz;
    if wallet='disabled' or valid_from is null or not isfinite(valid_from) or valid_from<t-interval '2 minutes'
      or (j->>'fxSource') is null or (j->>'fxSource') !~ '^[A-Za-z0-9._:-]{1,64}$'
      or j->>'serviceTier' is distinct from 'standard' or j->>'fx' is null or j->>'maxUsd' is null
      or j->>'source' is null or j->>'source' not in ('simulation','contract','provider')
      or (p_mode='live' and j->>'source'='simulation') then raise exception 'invalid_rate'; end if;
    foreach col in array array['input','cached','output','second','character','fx','maxUsd'] loop
      if j->>col is null then continue; end if;
      if j->>col !~ '^(0|[1-9][0-9]?)([.][0-9]{1,12})?$' or (j->>col)::numeric>10
        or (col<>'cached' and (j->>col)::numeric=0) then raise exception 'invalid_rate'; end if;
    end loop;
    if (task='text' and num_nonnulls(j->>'second',j->>'character',j->>'minimumMs',j->>'incrementMs')>0)
      or (task='transcription' and num_nonnulls(j->>'input',j->>'cached',j->>'output',j->>'character')>0)
      or (task='speech' and num_nonnulls(j->>'input',j->>'cached',j->>'output',j->>'second',j->>'minimumMs',j->>'incrementMs')>0)
      then raise exception 'rate_unit_mismatch'; end if;
    insert into paco_finance.rates(id,approval_digest,mode,transport,gateway_scope,gateway_model,gateway_step,service_tier,
      effective,actor,source,usd_to_eur,fx_source,max_usd,usd_input,usd_cached,usd_output,
      usd_second,usd_character,minimum_ms,increment_ms)
    values(reservation,digest,p_mode,'gateway',wallet,model_name,task,j->>'serviceTier',
      greatest(t,valid_from),who,j->>'source',(j->>'fx')::numeric,j->>'fxSource',(j->>'maxUsd')::numeric,
      (j->>'input')::numeric,(j->>'cached')::numeric,(j->>'output')::numeric,
      (j->>'second')::numeric,(j->>'character')::numeric,(j->>'minimumMs')::int,(j->>'incrementMs')::int)
    returning * into r;
    return jsonb_build_object('ok',true,'id',r.id);
  end if;

  if p_action in ('rates','dashboard','available') then
    select coalesce(jsonb_agg(paco_finance.gateway_rate(v.tariff) order by v.gateway_step),'[]'::jsonb) into rates
      from (select distinct on (a.gateway_step,a.gateway_model,a.service_tier) a as tariff,a.gateway_step
         from paco_finance.rates a where a.mode=p_mode and a.transport='gateway'
         and a.gateway_scope=wallet and a.effective<=t
         order by a.gateway_step,a.gateway_model,a.service_tier,a.effective desc) v
      where (v.tariff).usd_to_eur is not null;
    if p_action='rates' then return rates; end if;
    if p_action='dashboard' then
      return jsonb_build_object('at',t,'since',starts,'end',ends,'rates',rates,'activeRate',rates->0,
        'lastSuccess',(select jsonb_build_object('text',max(a.at_time) filter(where a.step='text'),
          'chat',max(a.at_time) filter(where a.feature='chat'),
          'analysis',max(a.at_time) filter(where a.feature in ('analysis','oral')),
          'transcription',max(a.at_time) filter(where a.step='transcription'),
          'speech',max(a.at_time) filter(where a.step='speech'))
          from paco_finance.calls a where a.mode=p_mode and a.gateway_scope=wallet
            and a.technical='success' and a.outcome='accepted' and a.byok is not true),
        'alerts',coalesce((select jsonb_agg(jsonb_build_object('bucket',a.bucket,'level',a.level))
          from paco_finance.alerts a where a.mode=p_mode and a.period=month_date),'[]'::jsonb),
        'subscribers',(select count(*) from public.entitlements e where e.stripe_mode=p_mode
          and e.paid_until>t and e.paid_from<=t and e.status in ('active','past_due','unpaid')),
        'unresolved',coalesce((select jsonb_agg(to_jsonb(k)) from (
          select a.id,a.at_time as at,a.model,coalesce(a.estimated,a.provision) as amount,
            coalesce(a.last_reason,case when a.generation_id is null then 'missing' else 'pending' end) as reason,a.tries
          from paco_finance.calls a where a.mode=p_mode and a.gateway_scope=wallet and (a.actual is null or a.byok)
          order by a.at_time desc,a.id desc limit 50) k),'[]'::jsonb),
        'totals',coalesce((select jsonb_agg(to_jsonb(k)) from (
          select a.bucket,sum(coalesce(a.actual,a.estimated,0)) as spent,
            sum(greatest(0,paco_finance.exposure(a)-coalesce(a.actual,a.estimated,0))) as pending,
            coalesce(sum(coalesce(a.actual,a.estimated,0)) filter(where a.tier in ('free','trial')),0) as unpaid
          from paco_finance.calls a where a.mode=p_mode and a.at_time>=starts and a.at_time<ends
          group by a.bucket) k),'[]'::jsonb));
    end if;
    balances := paco_finance.monthly_commitments(p_mode,month_date);
    foreach col in array array['text','audio','voice'] loop
      select case when count(*)=case when col='voice' then 3 else 1 end
         then sum(ceil((v->>'maxUsd')::numeric*(v->>'fx')::numeric*1000000)) end into held
        from jsonb_array_elements(rates) v where v->>'fx' is not null and
         (col='voice' or (col='text' and v->>'step'='text') or (col='audio' and v->>'step'='transcription'));
      committed := least(coalesce((caps->>'global')::bigint,0)-(balances->>'global')::bigint,
          coalesce((caps->>col)::bigint,0)-coalesce((balances->>col)::bigint,0));
      flags := flags || jsonb_build_object(col,held is not null and held>0 and committed>=held);
    end loop;
    return flags;
  end if;

  if p_action='reserve' then
    learner_id := (j->>'user')::uuid;
    op := (j->>'operation')::uuid;
    session_id := (j->>'session')::uuid;
    max_in := (j->>'maxInput')::int;
    max_out := (j->>'maxOutput')::int;
    measured := (j->>'durationMs')::int;
    chars := (j->>'characters')::int;
    step_num := coalesce((j->>'stepIndex')::int,1);
    attempt_num := coalesce((j->>'attempt')::int,1);
    if num_nonnulls(learner_id,op,tier_name,feature_name,bucket_name,task,model_name)<>7
      or wallet='disabled' or tier_name not in ('free','trial','pilot','premium')
      or j->>'serviceTier' is distinct from 'standard' or coalesce((j->>'tools')::int,0)<>0
      or step_num not between 1 and 8 or attempt_num not between 1 and 8
      or (session_id is not null)<>(feature_name='voice')
      or not (case feature_name
        when 'voice' then bucket_name='voice' and task in ('text','transcription','speech')
        when 'transcribe' then bucket_name='audio' and task='transcription'
        else feature_name in ('chat','analysis','oral') and bucket_name='text' and task='text' end)
      then raise exception 'invalid_reservation'; end if;
    actor_key := encode(sha256(convert_to('monmono:finance:v1:'||learner_id::text,'UTF8')),'hex');
    select * into c from paco_finance.calls a
     where a.mode=p_mode and a.actor_hash=actor_key and a.operation=op
       and (a.transport='direct' or a.gateway_scope<>wallet or a.voice_session is distinct from session_id
         or a.feature<>feature_name or a.tier<>tier_name
         or (a.step=task and a.step_index=step_num and a.attempt=attempt_num)) limit 1;
    if found then
      return jsonb_build_object('ok',false,'reason','duplicate',
        'id',case when c.gateway_scope=wallet and c.step=task and c.step_index=step_num and c.attempt=attempt_num then c.id end);
    end if;
    -- Une deuxième étape du même type peut utiliser le même modèle. Elle
    -- suit une étape terminée et acceptée, et conserve sa propre tentative.
    if step_num>1 and not exists (
      select from paco_finance.calls a where a.mode=p_mode and a.actor_hash=actor_key and a.operation=op
        and a.step=task and a.step_index=step_num-1 and a.gateway_scope=wallet
        and a.technical='success' and a.outcome='accepted'
    ) then return '{"ok":false,"reason":"closed"}'; end if;
    -- Une tentative supplémentaire doit être explicitement numérotée. Une
    -- génération de statut incertain ne peut jamais provoquer une relance.
    if attempt_num>1 and not exists (
      select from paco_finance.calls a where a.mode=p_mode and a.actor_hash=actor_key and a.operation=op
        and a.step=task and a.step_index=step_num and a.attempt=attempt_num-1 and a.gateway_scope=wallet
        and a.technical='unsent'
    ) then return '{"ok":false,"reason":"duplicate"}'; end if;

    -- Un quota déjà rendu, issu d'un autre mode, ou financé par le crédit
    -- direct historique, n'est pas un droit de dépenser chez Gateway.
    if feature_name='voice' then
      perform 1 from paco_voice.control ctl where not ctl.stopped and not ctl.incident for share;
      if not found then return '{"ok":false,"reason":"closed"}'; end if;
      perform 1 from paco_voice.calls v join paco_voice.consents cs on cs.student=v.student
        where v.id=session_id and v.student=learner_id and cs.enabled and v.state='connected'
          and v.deadline>t and v.heartbeat>t and v.tier=case when tier_name='trial' then 'free' else tier_name end
        for share of v,cs;
    else
      perform 1 from billing_private.quota_operations b join public.quotas q on q.id=b.id
        where b.id=op and b.mode=p_mode and b.tier=tier_name and b.version='launch-2'
          and q.user_id=learner_id and q.success is null and q.created_at>t-interval '10 minutes'
          and q.created_at<=t and t>=b.window_start and t<b.window_end
          and q.feature=case feature_name when 'oral' then 'analysis' when 'transcribe' then 'audio' else feature_name end
          and to_jsonb(b)->>'text_usd_micros' is null
        for share of b,q;
    end if;
    if not found then return '{"ok":false,"reason":"closed"}'; end if;
    if tier_name='premium' then
      select e.offer_code,e.status into offer_name,sub_status from public.entitlements e
        where e.user_id=learner_id and e.stripe_mode=p_mode
          and (e.paid_until>t or (p_mode='test' and e.status='active' and e.current_period_end>t
            and e.paid_until is null and e.paid_from is null and e.invoice_id is null))
          and (e.paid_from is null or e.paid_from<=t) and e.status in ('active','past_due','unpaid');
      if not found then return '{"ok":false,"reason":"closed"}'; end if;
    end if;
    select * into r from paco_finance.rates a where a.mode=p_mode and a.transport='gateway'
      and a.gateway_scope=wallet and a.gateway_model=model_name and a.gateway_step=task
      and a.service_tier=j->>'serviceTier' and a.effective<=t order by a.effective desc limit 1;
    if not found or r.usd_to_eur is null then return '{"ok":false,"reason":"price"}'; end if;
    if task='text' then
      if num_nonnulls(measured,chars)>0 or max_in is null or max_in not between 1 and 65536
        or max_out is null or max_out not between 1 and
          (case feature_name when 'chat' then 450 when 'voice' then 120 when 'oral' then 700 else 1400 end)
        then raise exception 'invalid_text_bounds'; end if;
      -- Aucun escompte de cache pour la réservation.
      expected := r.usd_input*max_in+r.usd_output*max_out;
    elsif task='transcription' then
      if num_nonnulls(max_in,max_out,chars)>0 or measured is null or measured not between 1 and
        (case when feature_name='voice' then 15000 else 90000 end) then raise exception 'invalid_audio_bounds'; end if;
      expected := paco_finance.round_audio(measured,r.minimum_ms,r.increment_ms)*r.usd_second;
    else
      if num_nonnulls(max_in,max_out,measured)>0 or chars is null or chars not between 1 and 240
        then raise exception 'invalid_speech_bounds'; end if;
      expected := chars*r.usd_character;
    end if;
    if expected is null or expected<=0 or expected>r.max_usd then
      return '{"ok":false,"reason":"price"}';
    end if;
    held := ceil(r.max_usd*r.usd_to_eur*1000000);
    balances := paco_finance.monthly_commitments(p_mode,month_date);
    foreach col in array array['global',bucket_name] loop
      cap := (caps->>col)::bigint;
      if cap is null or cap not between 1 and 999999990000 then return '{"ok":false,"reason":"closed"}'; end if;
      committed := coalesce((balances->>col)::bigint,0);
      if committed+held>cap then return '{"ok":false,"reason":"limit"}'; end if;
      balances := balances||jsonb_build_object(col,committed+held);
    end loop;
    insert into paco_finance.calls(mode,at_time,actor_hash,operation,tier,bucket,feature,vendor,model,
      currency,rate,duration_ms,provider_limit,provision,transport,gateway_scope,step,step_index,attempt,service_tier,
      offer_code,subscription_status,voice_session,max_input,max_output,characters,technical,retry_at)
    values(p_mode,t,actor_key,op,tier_name,bucket_name,feature_name,'gateway',model_name,'USD',r.id,
      measured,ceil(r.max_usd*1000000),held,'gateway',wallet,task,step_num,attempt_num,r.service_tier,offer_name,
      sub_status,session_id,max_in,max_out,chars,'reserved',t+interval '90 seconds')
    returning * into c;
  else
    if p_action not in ('bind','settle','result','reconcile','retry','correction')
      then raise exception 'unknown_action'; end if;
    select * into c from paco_finance.calls a where a.mode=p_mode and a.gateway_scope=wallet
      and a.id=(j->>'id')::uuid and a.transport='gateway' for update;
    if not found then raise exception 'attempt_missing'; end if;
    select * into strict r from paco_finance.rates a where a.mode=p_mode and a.gateway_scope=wallet and a.id=c.rate;
    if gen is not null and (gen !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{3,159}$' or
      (c.generation_id is not null and gen<>c.generation_id) or c.technical='unsent')
      then raise exception 'invalid_generation'; end if;
    if provider_name !~ '^[a-z0-9._-]{1,64}$' or served !~ '^[A-Za-z0-9_./:-]{1,128}$'
      then raise exception 'invalid_metadata'; end if;
    if p_action='bind' then
      if gen is null then raise exception 'missing_generation'; end if;
      if c.generation_id is null then
        update paco_finance.calls set generation_id=gen,bound_at=t where id=c.id;
      end if;
      return jsonb_build_object('ok',true,'id',c.id);
    elsif p_action='result' then
      if outcome_name is null or outcome_name not in ('accepted','rejected','aborted','unknown')
         or (c.outcome<>'unknown' and c.outcome<>outcome_name) then raise exception 'invalid_outcome'; end if;
      update paco_finance.calls set outcome=outcome_name where id=c.id and outcome='unknown';
      return jsonb_build_object('ok',true,'id',c.id);
    end if;
    digest := sha256(convert_to((j-'caps')::text,'UTF8'));
    if p_action='settle' then
      if c.settlement_digest is not null then
        if digest<>c.settlement_digest then raise exception 'settlement_conflict'; end if;
        return jsonb_build_object('ok',true,'id',c.id);
      end if;
      if status_name is null or status_name not in ('success','failed','aborted','unknown','unsent')
         or (j ? 'byok' and jsonb_typeof(j->'byok')<>'boolean') then raise exception 'invalid_settlement'; end if;
      foreach col in array array['input','output','cached','reasoning','billedMs','characters','credits','tools'] loop
        if j ? col and (j->>col is null or j->>col !~ '^[0-9]{1,8}$' or (j->>col)::int>10000000)
          then raise exception 'invalid_usage'; end if;
      end loop;
      token_in := (j->>'input')::int;
      token_out := (j->>'output')::int;
      cached_count := (j->>'cached')::int;
      thinking := (j->>'reasoning')::int;
      billed := (j->>'billedMs')::int;
      tools := (j->>'tools')::int;
      chars := (j->>'characters')::int;
      byok_value := (j->>'byok')::boolean;
      if cached_count>token_in or thinking>token_out then raise exception 'invalid_subtotal'; end if;
      if byok_value is not null and c.byok is not null and c.byok<>byok_value
        then raise exception 'inconsistent_byok'; end if;
      if status_name='unsent' then
        if num_nonnulls(c.generation_id,gen,token_in,token_out,cached_count,thinking,billed,tools,chars,
            j->>'credits',provider_name,served,byok_value)>0 then raise exception 'already_sent'; end if;
      -- Une réponse pédagogiquement rejetée n'annule pas les métriques reçues.
      -- Le raisonnement fait partie des sorties. Les jetons mis en cache font
      -- partie des entrées. Ni les outils imprévus ni les routes inconnues
      -- n'ont de tarif implicite.
      elsif status_name<>'unknown' and coalesce(tools,0)=0
         and (provider_name is null or provider_name=split_part(c.model,'/',1))
         and (served is null or served in (c.model,split_part(c.model,'/',2))) then
        if c.step='text' and token_in is not null and token_out is not null and token_in+token_out>0 then
          estimate := (token_in-coalesce(cached_count,0))*r.usd_input+
            coalesce(cached_count,0)*r.usd_cached+token_out*r.usd_output;
        elsif c.step='transcription' and (billed>0 or status_name='success') then
          estimate := paco_finance.round_audio(coalesce(nullif(billed,0),c.duration_ms),
            r.minimum_ms,r.increment_ms)*r.usd_second;
        elsif c.step='speech' and (chars>0 or status_name='success') then
          estimate := coalesce(nullif(chars,0),c.characters)*r.usd_character;
        end if;
      end if;
      update paco_finance.calls set technical=status_name,settled_at=t,settlement_digest=digest,
        generation_id=coalesce(c.generation_id,gen),bound_at=case when gen is not null then coalesce(c.bound_at,t) else c.bound_at end,
        input_tokens=token_in,output_tokens=token_out,cached_tokens=cached_count,reasoning_tokens=thinking,
        tools_count=tools,billed_ms=billed,characters=coalesce(chars,c.characters),credits=(j->>'credits')::int,
        provider=coalesce(c.provider,provider_name),served_model=coalesce(c.served_model,served),
        byok=coalesce(c.byok,byok_value),estimated_usd=estimate,estimated=round(estimate*r.usd_to_eur*1000000),
        actual=case when status_name='unsent' then 0 else c.actual end,
        retry_at=case when c.tries=0 and status_name<>'unsent' then t else c.retry_at end
       where id=c.id returning * into c;
    else
      reservation := (j->>'lease')::uuid;
      if reservation is null then raise exception 'missing_lease'; end if;
      if exists(select from paco_finance.gateway_changes h where h.lease=reservation and h.call_id=c.id
         and h.action=p_action and h.actor=who and h.request_digest=digest) then
        return jsonb_build_object('ok',true,'id',c.id,'actual',c.actual);
      end if;
      if p_action<>'correction' and (c.lease is distinct from reservation or c.lease_until<=t
          or c.lease_owner is distinct from who or c.reconciled_at is not null) then
        raise exception 'lease_lost';
      end if;
      prior_amount := coalesce(c.actual,c.estimated);
      prior_usd := coalesce(c.confirmed_usd,c.estimated_usd);
      if p_action='retry' then
        why := j->>'reason';
        if why is null or why not in ('missing','rate_limit','transient','invalid','unauthorized')
          then raise exception 'invalid_retry'; end if;
        update paco_finance.calls set lease=null,lease_owner=null,lease_until=null,last_reason=why,
          retry_at=case when c.tries<8 then t+make_interval(secs=>least(3600,30*(1<<(c.tries-1)))) end
          where id=c.id returning * into c;
      else
        if gen is null or gen is distinct from c.generation_id or jsonb_typeof(j->'byok') is distinct from 'boolean'
          or j->>'usd' is null or j->>'usd' !~ '^(0|[1-9][0-9]{0,7})([.][0-9]{1,15})?$'
          or j->>'upstreamUsd' !~ '^(0|[1-9][0-9]{0,7})([.][0-9]{1,15})?$'
          or served is distinct from c.model or provider_name is distinct from split_part(c.model,'/',1)
          then raise exception 'invalid_evidence'; end if;
        byok_value := (j->>'byok')::boolean;
        if c.byok is not null and c.byok<>byok_value then raise exception 'inconsistent_byok'; end if;
        reference_usd := (j->>'upstreamUsd')::numeric;
        if reference_usd is not null and not byok_value then raise exception 'unexpected_upstream'; end if;
        confirmed := (j->>'usd')::numeric;
        if p_action='correction' then
          why := j->>'reason';
          if why is null or why not in ('adjustment','provider_adjustment','duplicate_charge')
             or c.reconciled_at is null or c.confirmed_usd is null or c.byok is distinct from byok_value
             or (j->>'priorUsd')::numeric is distinct from c.confirmed_usd
             or c.confirmed_usd=confirmed then raise exception 'invalid_correction'; end if;
        else
          why := case when byok_value then 'byok' else 'generation' end;
        end if;
        -- upstream_usd est un prix de référence BYOK, jamais une seconde
        -- dépense attribuée ni un élément ajouté au débit de la passerelle.
        update paco_finance.calls set confirmed_usd=confirmed,upstream_usd=reference_usd,byok=byok_value,
          actual=round(confirmed*r.usd_to_eur*1000000),reconciled_at=t,reviewed_by=who,
          provider=provider_name,served_model=served,lease=null,lease_owner=null,lease_until=null,
          retry_at=null,last_reason=why where id=c.id returning * into c;
      end if;
      insert into paco_finance.gateway_changes
        (call_id,changed_at,actor,action,reason,prior,actual,prior_usd,actual_usd,lease,request_digest)
      values(c.id,t,who,p_action,why,prior_amount,c.actual,prior_usd,c.confirmed_usd,reservation,digest);
    end if;
  end if;
  if p_action<>'retry' then
    month_date := date_trunc('month',c.at_time at time zone 'Europe/Paris')::date;
    if balances is null then balances := paco_finance.monthly_commitments(p_mode,month_date); end if;
    -- Un paramètre de plafond manquant après l'envoi ne doit pas faire
    -- perdre la preuve. Le prochain départ exige de nouveau les deux plafonds.
    foreach col in array array['global',c.bucket] loop
      if coalesce(caps->>col,'') !~ '^[1-9][0-9]{0,11}$' then continue; end if;
      insert into paco_finance.alerts(mode,period,bucket,level,happened)
        select p_mode,month_date,col,n,t from unnest(array[80,90,100]) n
          where (balances->>col)::numeric*100>=(caps->>col)::numeric*n
      on conflict do nothing;
    end loop;
  end if;
  return jsonb_build_object('ok',true,'id',c.id,'provision',c.provision,'actual',c.actual);
end $rpc$;

revoke all on function
  paco_finance.gateway_rate(paco_finance.rates),
  paco_finance.exposure(paco_finance.calls),
  paco_finance.round_audio(integer,integer,integer),
  paco_finance.monthly_commitments(text,date),
  paco_finance.gateway_report(text,timestamptz,timestamptz,integer),
  paco_finance.gateway_queue(text,text,uuid,boolean,jsonb),
  public.paco_gateway_action(text,text,jsonb)
from public,anon,authenticated,service_role,paco_admin,paco_make,paco_worker;
grant execute on function public.paco_gateway_action(text,text,jsonb) to service_role;
end
$monmono_gateway_migration$;
