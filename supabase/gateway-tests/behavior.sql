-- Exécuter uniquement dans la transaction annulée du lanceur sur socket privé.
-- Aucune donnée réelle, aucun fournisseur, aucune clé. Toutes les valeurs
-- monétaires retournées en EUR sont des micro-euros.
begin;
do $checks$
declare
  rel regclass;
  proc regprocedure := 'public.paco_gateway_action(text,text,jsonb)'::regprocedure;
  role_name text;
begin
  if inet_server_addr() is not null or current_setting('listen_addresses')<>'' then
    raise exception 'local_socket_only';
  end if;
  foreach role_name in array array['anon','authenticated','service_role','paco_worker','paco_admin','paco_make'] loop
    if has_function_privilege(role_name,proc,'EXECUTE')<>(role_name='service_role')
      or has_schema_privilege(role_name,'paco_finance','USAGE') then
        raise exception 'Droits RPC ou schéma incorrects pour %',role_name;
    end if;
    foreach rel in array array['paco_finance.calls'::regclass,'paco_finance.rates'::regclass,
        'paco_finance.gateway_changes'::regclass] loop
      if not (select relrowsecurity from pg_class where oid=rel)
         or has_table_privilege(role_name,rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
         or has_any_column_privilege(role_name,rel,'SELECT,INSERT,UPDATE') then
        raise exception 'Accès direct à % par %',rel,role_name;
      end if;
    end loop;
  end loop;
end
$checks$;
set local role authenticated;
do $deny$
begin
  begin
    perform public.paco_gateway_action('test','available','{"scope":"monmono-test"}');
    raise exception 'RPC accessible aux élèves';
  exception when insufficient_privilege then null;
  end;
end
$deny$;
reset role;

set local role service_role;
select public.paco_gateway_action('test','rates','{"scope":"monmono-test"}');
reset role;

do $scenario$
declare
  admin_id constant uuid := gen_random_uuid();
  student_id constant uuid := gen_random_uuid();
  caps constant jsonb := '{"global":2000000,"text":2000000,"audio":2000000,"voice":2000000}';
  base constant jsonb := jsonb_build_object('scope','monmono-test','caps',caps);
  manager constant jsonb := base || jsonb_build_object('user',admin_id);
  learner constant jsonb := base || jsonb_build_object('user',student_id,'tier','free');
  prices constant jsonb := manager || '{"source":"simulation","fx":"1","fxSource":"fixture","serviceTier":"standard","maxUsd":"0.1"}';
  model constant jsonb := '{"step":"text","model":"openai/gpt-4.1-mini","serviceTier":"standard"}';
  audio constant jsonb := '{"step":"transcription","model":"openai/gpt-transcribe","serviceTier":"standard"}';
  speech constant jsonb := '{"step":"speech","model":"elevenlabs/eleven-flash-v2.5","serviceTier":"standard"}';
  text_request constant jsonb := model || '{"maxInput":80,"maxOutput":20}';
  text_price constant jsonb := prices || model || '{"input":"0.001","cached":"0.0005","output":"0.001"}';
  chat constant jsonb := learner || text_request || '{"feature":"chat","bucket":"text"}';
  voice_terms constant jsonb := '{"credit":{"plan":"free","limit":120},"budget":{"monthly":1000000,"base":0,"perSecond":1}}';
  receipt constant jsonb := '{"provider":"openai","servedModel":"openai/gpt-4.1-mini","byok":false}';
  range_filter constant jsonb := manager || jsonb_build_object('from',now()-interval '1 minute','to',now()+interval '1 hour');
  requests uuid[] := array(select gen_random_uuid() from generate_series(1,10));
  turn uuid := gen_random_uuid();
  call_id uuid;
  call_start timestamptz;
  args jsonb;
  data jsonb;
  proof jsonb;
  rpc jsonb;
  report jsonb;
  stamp timestamptz;
  student_hash text;
  n integer;
  paid bigint;
  amount bigint;
  units bigint;
  observed integer;
  first_attempt uuid;
  operation_id uuid;
  step_num int;
  lease_id uuid;
  rate_id uuid;
begin
  -- Les anciennes lignes et la RPC de règlement restent utilisables.
  if (select count(*) from paco_finance.calls where transport='direct' and at_time='2018-01-02')<>2 then
    raise exception 'Historique direct manquant';
  end if;
  perform public.paco_cost_action('test','settle',
    '{"id":"dd000000-0000-4000-8000-000000000002","input":10,"output":10}');
  if not exists(select from paco_finance.calls where id='dd000000-0000-4000-8000-000000000002'
    and estimated=20 and actual is null) then raise exception 'Règlement direct historique perdu'; end if;

  insert into auth.users(id,created_at,email,email_confirmed_at,is_anonymous)
    values(admin_id,now(),'admin-ledger@example.invalid',now(),false),
          (student_id,now(),'student-ledger@example.invalid',now(),false);
  insert into studio.studio_members(user_id,role) values(admin_id,'admin'),(student_id,'editor');
  foreach operation_id in array requests loop
    insert into public.quotas(id,user_id,feature)
      values(operation_id,student_id,case when operation_id=requests[7] then 'analysis' else 'chat' end);
    insert into billing_private.quota_operations(id,mode,tier,fingerprint,day_cap,month_cap,window_start,window_end)
      values(operation_id,'test',case operation_id when requests[7] then 'trial' when requests[8] then 'premium' else 'free' end,
        repeat('a',64),3,30,now()-interval '1 day',now()+interval '1 day');
  end loop;
  -- Saturation du crédit non renouvelable. L'ancien garde-fou reste local
  -- aux fournisseurs directs. Aucune échéance ni consommateur de ce crédit
  -- ne doit entrer dans la nouvelle logique de dépense.
  if not exists(select from pg_proc where oid='public.paco_cost_action(text,text,jsonb)'::regprocedure
      and prosrc like '%2027-01-13 23:00:00+00%' and prosrc like '%grant_expired%')
    or exists(select from pg_proc where oid='public.paco_gateway_action(text,text,jsonb)'::regprocedure
      and (prosrc like '%2027-01-13%' or prosrc like '%studio.paco_limits%' or prosrc like '%paco_text_grant%'))
    then raise exception 'Expiration du crédit direct mal isolée'; end if;
  insert into studio.paco_limits(key,stamp,hits) values('coach:v1:openai',now(),15000000)
    on conflict(key) do update set hits=excluded.hits;
  begin
    perform public.paco_cost_action('test','reserve',learner||jsonb_build_object('operation',gen_random_uuid())||
      '{"vendor":"openai","model":"gpt-4.1-mini","feature":"chat","bucket":"text","currency":"USD",
        "max":2000,"grants":{"openai":15000000}}');
    raise exception 'Envoi direct après épuisement';
  exception when raise_exception then if sqlerrm<>'grant_limit' then raise; end if;
  end;
  if exists(select from pg_attribute where attrelid='billing_private.quota_operations'::regclass
       and attname='text_usd_micros' and not attisdropped) then
    update billing_private.quota_operations set text_usd_micros=2500 where id=requests[10];
    if public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[10]))->>'reason'
       is distinct from 'closed' then raise exception 'Opération directe financée deux fois'; end if;
  end if;
  begin
    perform public.paco_gateway_action('test','rates','{"scope":"monmono-worker-test"}');
    raise exception 'Portefeuille de production Studio accepté';
  exception when raise_exception then if sqlerrm<>'gateway_identity' then raise; end if;
  end;
  begin
    perform public.paco_gateway_action('test','dashboard',learner);
    raise exception 'Éditeur admis';
  exception when raise_exception then if sqlerrm<>'admin_required' then raise; end if;
  end;
  begin
    perform public.paco_gateway_action('live','price',text_price||jsonb_build_object('effective',now(),'scope','monmono-live'));
    raise exception 'Tarif simulé en réel';
  exception when raise_exception then if sqlerrm<>'invalid_rate' then raise; end if;
  end;
  args := chat || jsonb_build_object('operation',requests[1]);
  if public.paco_gateway_action('test','reserve',args)->>'reason' is distinct from 'price'
    then raise exception 'Départ sans tarif'; end if;
  perform public.paco_gateway_action('test','price',text_price||jsonb_build_object('effective',clock_timestamp()));
  perform public.paco_gateway_action('test','price',prices||audio||jsonb_build_object('effective',clock_timestamp())
      || '{"second":"0.000125","minimumMs":1000,"incrementMs":1000}');
  perform public.paco_gateway_action('test','price',prices||speech||jsonb_build_object('effective',clock_timestamp())
      || '{"character":"0.001"}');
  if public.paco_gateway_action('test','available',base) is distinct from '{"text":true,"voice":true,"audio":true}'::jsonb
    or public.paco_gateway_action('test','available',base-'caps') is distinct from '{"text":false,"voice":false,"audio":false}'::jsonb
    or (public.paco_cost_action('test','rate','{}')->>'transport') is distinct from 'direct'
    then raise exception 'Disponibilité ou tarifs historiques invalides'; end if;
  if public.paco_gateway_action('test','reserve',args||'{"maxInput":81}')->>'reason' is distinct from 'price'
    or public.paco_gateway_action('test','reserve',args||'{"scope":"monmono-other-test"}')->>'reason' is distinct from 'price'
    or public.paco_gateway_action('test','reserve',args||manager)->>'reason' is distinct from 'closed'
    or public.paco_gateway_action('live','reserve',args||'{"scope":"monmono-live"}')->>'reason' is distinct from 'closed'
    or public.paco_gateway_action('test','reserve',args-'caps')->>'reason' is distinct from 'closed'
    or public.paco_gateway_action('test','reserve',args||'{"caps":{"global":100000,"text":99999}}')->>'reason' is distinct from 'limit'
    then raise exception 'Départ non financé'; end if;
  rpc := public.paco_gateway_action('test','reserve',args||'{"caps":{"global":100000,"text":100000}}');
  first_attempt := (rpc->>'id')::uuid;
  if first_attempt is null or (rpc->>'provision')::bigint is distinct from 100000
    or public.paco_gateway_action('test','reserve',args)->>'reason' is distinct from 'duplicate'
    or (select hits from studio.paco_limits where key='coach:v1:openai') is distinct from 15000000
    or (select count(*) from paco_finance.alerts where mode='test' and bucket in ('global','text'))<>6
    then raise exception 'Provision, alerte ou rejeu incorrect'; end if;
  args := base || jsonb_build_object('id',first_attempt,'generationId','gen-A');
  perform public.paco_gateway_action('test','bind',args);
  perform public.paco_gateway_action('test','bind',args);
  begin
    perform public.paco_gateway_action('test','bind',args||'{"scope":"monmono-other-test"}');
    raise exception 'Justificatif hors périmètre';
  exception when raise_exception then if sqlerrm<>'attempt_missing' then raise; end if;
  end;
  data := args || '{"technical":"success","input":50,"cached":20,"output":20,"reasoning":5}';
  perform public.paco_gateway_action('test','settle',data);
  perform public.paco_gateway_action('test','settle',data);
  perform public.paco_gateway_action('test','result',args||'{"outcome":"rejected"}');
  update public.quotas set success=false where id=requests[1];
  report := public.paco_gateway_action('test','report',range_filter);
  if jsonb_array_length(report)<>1 or report->0->>'outcome' is distinct from 'rejected'
      or report->0->>'state' is distinct from 'estimated'
      or (report->0->>'micros')::bigint is distinct from 60000
      or (report->0->>'pending')::bigint is distinct from 40000 then raise exception 'Erreur estimation / cache'; end if;
  data := public.paco_gateway_action('test','pending',manager);
  if jsonb_array_length(data->'items')<>1 or data#>>'{items,0,lease}' is not null then
    raise exception 'Lecture préparatoire non neutre'; end if;
  rpc := public.paco_gateway_action('test','claim',manager||jsonb_build_object('ids',jsonb_build_array(first_attempt)));
  lease_id := (rpc#>>'{items,0,lease}')::uuid;
  if lease_id is null or jsonb_array_length(public.paco_gateway_action('test','claim',manager)->'items')<>0
    then raise exception 'Bail concurrent'; end if;
  proof := args || manager || receipt || jsonb_build_object('lease',lease_id,'usd','0.04');
  begin
    perform public.paco_gateway_action('test','reconcile',proof||'{"generationId":"gen-B"}');
    raise exception 'Mauvais justificatif';
  exception when raise_exception then if sqlerrm<>'invalid_generation' then raise; end if;
  end;
  perform public.paco_gateway_action('test','reconcile',proof);
  perform public.paco_gateway_action('test','reconcile',proof);
  report := public.paco_gateway_action('test','report',range_filter);
  if report->0->>'state' is distinct from 'actual' or (report->0->>'micros')::bigint is distinct from 40000
     or (report->0->>'pending')::bigint is distinct from 0
     or jsonb_array_length(public.paco_gateway_action('test','history',manager))<>1 then
    raise exception 'Rapprochement non idempotent';
  end if;
  data := public.paco_gateway_action('test','dashboard',manager);
  if (data#>>'{totals,0,spent}')::bigint is distinct from 40000 or data#>>'{lastSuccess,text}' is not null
     or (public.paco_gateway_action('test','coverage',manager)->>'costCoverageStart')::timestamptz
        is distinct from (report->0->>'at')::timestamptz then raise exception 'Synthèse incorrecte'; end if;

  -- Échec de finalisation et absence de reçu. Rien n'est inventé ni libéré.
  rpc := public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[2]));
  args := base || jsonb_build_object('id',rpc->>'id');
  begin
    perform public.paco_gateway_action('test','bind',args||'{"generationId":"gen-A"}');
    raise exception 'Reçu dupliqué';
  exception when unique_violation then null;
  end;
  perform public.paco_gateway_action('test','settle',args||'{"technical":"aborted"}');
  select value into data from jsonb_array_elements(public.paco_gateway_action('test','report',range_filter))
    where value->>'id'=args->>'id';
  if data->>'micros' is not null or data->>'state' is distinct from 'incomplete'
     or (data->>'pending')::bigint is distinct from 100000 then raise exception 'Abandon remis à zéro'; end if;
  perform public.paco_gateway_action('test','bind',args||'{"generationId":"gen-B"}');
  rpc := public.paco_gateway_action('test','claim',manager);
  proof := args || manager || jsonb_build_object('lease',rpc#>>'{items,0,lease}','reason','rate_limit');
  perform public.paco_gateway_action('test','retry',proof);
  perform public.paco_gateway_action('test','retry',proof);
  if jsonb_array_length(public.paco_gateway_action('test','claim',manager)->'items')<>0
     or not exists(select from paco_finance.calls where operation=requests[2] and tries=1 and lease is null
       and retry_at>clock_timestamp() and last_reason='rate_limit') then raise exception 'Temporisation perdue'; end if;

  -- Un échec avant départ libère la retenue et autorise une tentative distincte.
  args := chat || jsonb_build_object('operation',requests[3]);
  rpc := public.paco_gateway_action('test','reserve',args);
  data := base || jsonb_build_object('id',rpc->>'id');
  perform public.paco_gateway_action('test','settle',data||'{"technical":"unsent"}');
  if not exists(select from paco_finance.calls where operation=requests[3] and actual=0
      and confirmed_usd is null and generation_id is null and paco_finance.exposure(calls)=0)
    then raise exception 'Non-départ non libéré'; end if;
  rpc := public.paco_gateway_action('test','reserve',args||'{"attempt":2}');
  perform public.paco_gateway_action('test','settle',base || jsonb_build_object('id',rpc->>'id')
    || '{"technical":"failed","byok":true,"generationId":"gen-C","input":10,"output":5}');
  rpc := public.paco_gateway_action('test','claim',manager);
  proof := manager || receipt || jsonb_build_object('id',rpc#>>'{items,0,id}','lease',rpc#>>'{items,0,lease}',
     'generationId','gen-C','usd','0.001');
  begin
    perform public.paco_gateway_action('test','reconcile',proof);
    raise exception 'Contradiction BYOK acceptée';
  exception when raise_exception then if sqlerrm<>'inconsistent_byok' then raise; end if;
  end;
  perform public.paco_gateway_action('test','reconcile',proof||'{"byok":true,"upstreamUsd":"0.02"}');
  select value into data from jsonb_array_elements(public.paco_gateway_action('test','report',range_filter))
    where value->>'id'=proof->>'id';
  if (data->>'micros')::bigint is distinct from 1000 or data->>'state' is distinct from 'incomplete'
    or (data->>'pending')::bigint is distinct from 99000 or (data->>'upstreamUsd')::numeric is distinct from .02
    then raise exception 'BYOK confondu avec la facture Gateway'; end if;

  -- Tour simulé. Le compteur de découverte reste un seul crédit gratuit.
  call_start := clock_timestamp();
  perform paco_voice.run(student_id,'consent',voice_terms||'{"request":{"enabled":true}}',call_start,true);
  rpc := paco_voice.run(student_id,'reserve',voice_terms||
      jsonb_build_object('request',jsonb_build_object('key',gen_random_uuid())),call_start,true);
  call_id := (rpc#>>'{session,id}')::uuid;
  args := voice_terms || jsonb_build_object('request',jsonb_build_object('id',call_id));
  perform paco_voice.run(student_id,'connect',args,call_start,true);
  data := learner || jsonb_build_object('operation',turn,'session',call_id,'feature','voice','bucket','voice','tier','trial');
  for step_num in 1..3 loop
    rpc := public.paco_gateway_action('test','reserve',data||
      case step_num when 1 then audio||'{"durationMs":8000}' when 2 then text_request else speech||'{"characters":3}' end);
    if rpc->>'ok' is distinct from 'true' then raise exception 'Étape vocale indisponible %',step_num; end if;
    proof := base||jsonb_build_object('id',rpc->>'id','technical','success');
    if step_num=2 then proof := proof||'{"input":1,"output":1}'; end if;
    perform public.paco_gateway_action('test','settle',proof);
    perform public.paco_gateway_action('test','result',proof||'{"outcome":"accepted"}');
  end loop;
  rpc := paco_voice.run(student_id,'finish',args,call_start+interval '8 seconds',true);
  if (rpc->>'remaining')::int is distinct from 112 then raise exception 'Crédit vocal incorrect'; end if;
  select count(*),sum((value->>'micros')::bigint),sum((value->>'units')::bigint),
    count(distinct value->>'operation') into n,amount,units,observed
  from jsonb_array_elements(public.paco_gateway_action('test','report',range_filter))
   where value->>'feature'='voice' and value->>'tier'='trial' and value->>'session'=call_id::text;
  if n<>3 or units<>8 or observed<>1 or amount<>6000 or exists(select from public.quotas
       where user_id=student_id and feature='audio') then raise exception 'Tour vocal mal imputé'; end if;
  perform paco_voice.run(student_id,'consent',voice_terms||'{"request":{"enabled":false}}',clock_timestamp(),true);
  if public.paco_gateway_action('test','reserve',data||audio||'{"durationMs":8000}'||
     jsonb_build_object('operation',gen_random_uuid()))->>'reason' is distinct from 'closed'
     then raise exception 'Refus de consentement ignoré'; end if;

  -- Change de gestion daté, indépendant d'un tarif plus récent.
  data := text_price || jsonb_build_object('version',gen_random_uuid(),'fx','0.92','effective',clock_timestamp());
  rpc := public.paco_gateway_action('test','price',data);
  if rpc is distinct from public.paco_gateway_action('test','price',data) then raise exception 'Tarif non idempotent'; end if;
  rpc := public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[4]));
  if (rpc->>'provision')::bigint is distinct from 92000 then raise exception 'Change incorrect'; end if;
  data := base || jsonb_build_object('id',rpc->>'id','generationId','gen-D');
  perform public.paco_gateway_action('test','settle',data||'{"technical":"success"}');
  perform public.paco_gateway_action('test','price',text_price||jsonb_build_object('effective',clock_timestamp()));
  rpc := public.paco_gateway_action('test','claim',manager);
  proof := manager || data || receipt || jsonb_build_object('lease',rpc#>>'{items,0,lease}','usd','0.012500');
  rpc := public.paco_gateway_action('test','reconcile',proof);
  if (rpc->>'actual')::bigint is distinct from 11500 then raise exception 'Tarif redaté'; end if;
  proof := proof || jsonb_build_object('lease',gen_random_uuid(),'reason','adjustment','priorUsd','0.0125','usd','0.010000000000001');
  perform public.paco_gateway_action('test','correction',proof);
  perform public.paco_gateway_action('test','correction',proof);
  if not exists(select from paco_finance.gateway_changes where lease=(proof->>'lease')::uuid and prior=11500
       and actual=9200 and actual_usd=.010000000000001 and reason='adjustment') then
    raise exception 'Correction non traçable';
  end if;

  -- Cas exceptionnel d'un historique importé sans taux de change.
  rpc := public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[5]));
  data := base || jsonb_build_object('id',rpc->>'id','generationId','gen-E');
  perform public.paco_gateway_action('test','settle',data||'{"technical":"aborted"}');
  update paco_finance.rates set usd_to_eur=null,fx_source=null
    where id=(select rate from paco_finance.calls where operation=requests[5]);
  if public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[6]))->>'reason'
      is distinct from 'price' then raise exception 'Départ sans change'; end if;
  rpc := public.paco_gateway_action('test','claim',manager);
  proof := manager || data || receipt || jsonb_build_object('lease',rpc#>>'{items,0,lease}','usd','0.012500');
  perform public.paco_gateway_action('test','reconcile',proof);
  select value into data from jsonb_array_elements(public.paco_gateway_action('test','report',range_filter))
    where value->>'id'=proof->>'id';
  if (data->>'usd')::numeric is distinct from .0125 or data->>'micros' is not null or data->>'state' is distinct from 'incomplete'
    or (data->>'pending')::bigint is distinct from 100000 then raise exception 'Faux montant sans change'; end if;
  perform public.paco_gateway_action('test','price',text_price||jsonb_build_object('effective',clock_timestamp()));
  if (public.paco_gateway_action('test','dashboard',manager)#>>'{lastSuccess,speech}') is null then
    raise exception 'Dernier succès vocal perdu';
  end if;

  -- Rattachement de l'oral au quota partagé de l'essai, puis changement de
  -- formule. Jamais de rattachement rétroactif des appels gratuits ou d'essai.
  rpc := public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[7],
       'tier','trial','feature','oral'));
  if rpc->>'ok' is distinct from 'true' then raise exception 'Oral essai rejeté'; end if;
  data := base || jsonb_build_object('id',rpc->>'id');
  perform public.paco_gateway_action('test','settle',data||'{"technical":"success","input":3,"output":2}');
  perform public.paco_gateway_action('test','result',data||'{"outcome":"accepted"}');
  args := chat||jsonb_build_object('operation',requests[7],'tier','trial','feature','oral','stepIndex',2);
  rpc := public.paco_gateway_action('test','reserve',args);
  if rpc->>'ok' is distinct from 'true' or public.paco_gateway_action('test','reserve',args)->>'reason' is distinct from 'duplicate'
    then raise exception 'Deuxième étape avec même modèle non protégée'; end if;
  update public.quotas set success=true where id=requests[7];
  insert into public.entitlements(user_id,status,stripe_mode,offer_code,paid_from,paid_until)
    values(student_id,'active','test','premium_3m',now()-interval '10 minutes',now()+interval '3 months');
  rpc := public.paco_gateway_action('test','reserve',chat||jsonb_build_object('operation',requests[8],'tier','premium'));
  if rpc->>'ok' is distinct from 'true' then raise exception 'Appel premium rejeté'; end if;
  update public.entitlements set offer_code='premium_6m' where user_id=student_id;
  report := public.paco_gateway_action('test','report',range_filter);
  if exists(select from jsonb_array_elements(report) e where e->>'tier' in ('free','trial') and e->>'offer' is not null)
    or not exists(select from jsonb_array_elements(report) e where e->>'tier'='premium' and e->>'offer'='premium_3m'
      and e->>'subscriptionStatus'='active')
    or not exists(select from jsonb_array_elements(report) e where e->>'tier'='trial' and e->>'feature'='oral'
      and e->>'plan'='free') then raise exception 'Attribution rétroactive'; end if;

  -- Un reçu lié avant interruption devient éligible. Un bail expiré ne
  -- peut valider une confirmation ni remplacer un bail plus récent.
  data := base || jsonb_build_object('id',rpc->>'id','generationId','gen-F');
  perform public.paco_gateway_action('test','bind',data);
  update paco_finance.calls set retry_at=clock_timestamp()-interval '2 minutes' where operation=requests[8];
  rpc := public.paco_gateway_action('test','claim',manager);
  proof := data || manager || receipt || jsonb_build_object('lease',rpc#>>'{items,0,lease}','usd','0.004');
  update paco_finance.calls set lease_until=clock_timestamp()-interval '1 second' where operation=requests[8];
  rpc := public.paco_gateway_action('test','claim',manager);
  begin
    perform public.paco_gateway_action('test','reconcile',proof);
    raise exception 'Bail périmé utilisé';
  exception when raise_exception then if sqlerrm<>'lease_lost' then raise; end if;
  end;
  perform public.paco_gateway_action('test','reconcile',proof||jsonb_build_object('lease',rpc#>>'{items,0,lease}'));
  perform public.paco_gateway_action('test','settle',data||'{"technical":"success","input":5,"output":2}');
  if not exists(select from paco_finance.calls where operation=requests[8] and actual=4000 and estimated=7000
      and tries=2 and paco_finance.exposure(calls)=4000)
     then raise exception 'Règlement tardif destructif'; end if;
  update public.quotas set success=true,created_at=clock_timestamp() where id=requests[9];
  stamp := (public.paco_gateway_action('test','coverage',manager)->>'costCoverageStart')::timestamptz;
  if stamp is null or stamp<=(select created_at from public.quotas where id=requests[9])
    then raise exception 'Couverture inventée sur les quotas orphelins'; end if;
  if exists(select from paco_finance.calls where operation=requests[9]) then raise exception 'Coût inventé'; end if;

  -- Page frontière de 1 000 tentatives à la même date. Aucune identité ni
  -- aucun élément externe ne sont requis après suppression du compte.
  select a.actor_hash,a.rate into student_hash,rate_id from paco_finance.calls a where a.operation=requests[8];
  delete from auth.users where id=student_id;
  if (public.paco_gateway_action('test','report',range_filter)->0->>'account') is distinct from student_hash then
    raise exception 'Dépenses perdues à la suppression';
  end if;
  insert into paco_finance.calls(mode,at_time,actor_hash,operation,tier,bucket,feature,vendor,model,
    currency,rate,provider_limit,provision,transport,gateway_scope,step,step_index,attempt,service_tier,
    max_input,max_output,technical,estimated,estimated_usd)
  select 'test','2019-01-03',student_hash,gen_random_uuid(),'free','text','chat','gateway','openai/gpt-4.1-mini',
    'USD',rate_id,100000,100000,'gateway','monmono-test','text',1,1,'standard',80,20,'success',1000,.001
    from generate_series(1,1003);
  data := manager || '{"from":"2019-01-01T00:00:00Z","to":"2019-02-01T00:00:00Z"}';
  stamp := clock_timestamp();
  report := public.paco_gateway_action('test','report',data);
  rpc := public.paco_gateway_action('test','report',data||'{"offset":1000}');
  if clock_timestamp()>stamp+interval '6 seconds' then raise exception 'Budget de lecture RPC dépassé'; end if;
  raise notice 'Lecture de 1003 tentatives en 2 pages, % ms',
    round(1000 * extract(epoch from (clock_timestamp() - stamp)), 2);
  select count(distinct value->>'id'),sum((value->>'micros')::bigint) into n,paid
    from jsonb_array_elements(report||rpc);
  if jsonb_array_length(report)<>1000 or jsonb_array_length(rpc)<>3 or n<>1003 or paid<>1003000
    then raise exception 'Pagination instable'; end if;
end
$scenario$;
rollback;
