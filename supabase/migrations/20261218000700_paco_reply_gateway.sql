-- A v4 chat reply is a separate, speech-only operation. No production tariff
-- or proof of voice ownership is installed here. Flash remains valid for calls.
do $migration$
declare
  rpc regprocedure := 'public.paco_gateway_action(text,text,jsonb)'::regprocedure;
  body text;
  rule text;
begin
  set local lock_timeout = '3s';
  if (select md5(prosrc) from pg_proc where oid=rpc) is distinct from '2e02056ee59fec0c06858a21ce23335a'
    then raise exception 'paco_gateway_reservation_drift'; end if;

  -- Extend just the two model lists. Preserve all prior bounds and the ability
  -- to reconcile direct and Flash rows. Refuse an unexpected schema.
  select pg_get_constraintdef(oid) into strict rule from pg_constraint
    where conrelid='paco_finance.rates'::regclass and conname='rate_shape';
  if strpos(rule, $q$gateway_model = 'elevenlabs/eleven-flash-v2.5'::text$q$)=0 then
    raise exception 'paco_gateway_rate_drift'; end if;
  alter table paco_finance.rates drop constraint rate_shape;
  execute 'alter table paco_finance.rates add constraint rate_shape ' ||
    replace(rule,$q$gateway_model = 'elevenlabs/eleven-flash-v2.5'::text$q$,
      $q$gateway_model in ('elevenlabs/eleven-flash-v2.5','elevenlabs/eleven-v4')$q$);
  select pg_get_constraintdef(oid) into strict rule from pg_constraint
    where conrelid='paco_finance.calls'::regclass and conname='call_transport_shape';
  if strpos(rule,$q$'elevenlabs/eleven-flash-v2.5'::text$q$)=0 then
    raise exception 'paco_gateway_call_drift'; end if;
  alter table paco_finance.calls drop constraint call_transport_shape,
    add column reply_dispatched_at timestamptz;
  execute 'alter table paco_finance.calls add constraint call_transport_shape ' ||
    replace(rule,$q$'elevenlabs/eleven-flash-v2.5'::text$q$,
      $q$'elevenlabs/eleven-flash-v2.5'::text,'elevenlabs/eleven-v4'::text$q$);

  create or replace function paco_finance.reply_funded(
    env text, wallet text, stamp timestamptz, chars int, budget jsonb
  ) returns boolean language plpgsql stable set search_path='' as $fund$
  declare
    monthly bigint := (budget->>'monthly')::bigint;
    daily bigint := (budget->>'daily')::bigint;
    today date := (stamp at time zone 'Europe/Paris')::date;
    starts date := date_trunc('month',today::timestamp)::date;
    price paco_finance.rates;
    held bigint;
    replies bigint;
    all_today bigint;
  begin
    if monthly is null or monthly not between 1 and 999999990000
      or daily<=0 or chars is null or chars not between 1 and 300 then return false; end if;
    select * into price from paco_finance.rates r where r.mode=env and r.transport='gateway'
      and r.gateway_scope=wallet and r.gateway_model='elevenlabs/eleven-v4'
      and r.gateway_step='speech' and r.service_tier='standard' and r.effective<=stamp
      order by r.effective desc limit 1;
    if not found or price.usd_to_eur is null or price.usd_character*chars>price.max_usd
      or price.source='simulation' then return false; end if;
    held:=ceil(price.max_usd*price.usd_to_eur*1000000);
    select coalesce(sum(paco_finance.exposure(c)) filter(where c.operation=c.voice_session),0),
        coalesce(sum(paco_finance.exposure(c)) filter(where c.at_time>=today::timestamp at time zone 'Europe/Paris'),0)
      into replies,all_today from paco_finance.calls c
      where c.mode=env and c.bucket='voice' and c.at_time>=starts::timestamp at time zone 'Europe/Paris'
         and c.at_time<(starts+interval '1 month') at time zone 'Europe/Paris';
    return replies+held<=monthly and (daily is null or all_today+held<=daily);
  end
  $fund$;

  body:=pg_get_functiondef(rpc);
  -- An extra speech rate must neither satisfy nor close the three-rate test
  -- for a continuous call. Both flows still share the same financial caps.
  body:=replace(body,$match$(col='voice' or (col='text'$match$,
    $patch$((col='voice' and v->>'model'<>'elevenlabs/eleven-v4') or (col='text'$patch$);
  body:=replace(body,$match$    return flags;$match$,$patch$
    select ceil((v->>'maxUsd')::numeric*(v->>'fx')::numeric*1000000) into held
      from jsonb_array_elements(rates) v
      where v->>'model'='elevenlabs/eleven-v4' and v->>'source'<>'simulation';
    if not found then return flags; end if;
    committed:=least(coalesce((caps->>'global')::bigint,0)-coalesce((balances->>'global')::bigint,0),
                     coalesce((caps->>'voice')::bigint,0)-coalesce((balances->>'voice')::bigint,0));
    return flags || jsonb_build_object('reply',held is not null and held>0 and committed>=held);
  $patch$);
  body:=replace(body,$match$'speech',max(a.at_time) filter(where a.step='speech')$match$,
    $patch$'speech',max(a.at_time) filter(where a.step='speech' and a.model<>'elevenlabs/eleven-v4'),
          'reply',max(a.at_time) filter(where a.step='speech' and a.model='elevenlabs/eleven-v4')$patch$);
  body:=replace(body,$match$    -- begin daily reply$match$,$patch$
    if (model_name='elevenlabs/eleven-v4') is distinct from (j ? 'replyBudget')
      or (j ? 'replyBudget' and feature_name<>'voice') then return '{"ok":false,"reason":"closed"}'; end if;
  $patch$);
  body:=replace(body,$match$d.practice_day=(t at time zone 'Europe/Paris')::date$match$,
    $patch$d.model=model_name and d.characters=chars and not d.revoked$patch$);
  body:=replace(body,$match$ -- end daily reply$match$,'');
  body:=replace(body,$match$chars not between 1 and 240$match$,
    $patch$chars not between 1 and (case when j ? 'replyBudget' then 300 else 240 end)$patch$);

  -- The RPC for the first click already called reserve inside its transaction.
  -- Redeem the server-only ticket once, just before the SDK crosses the wire.
  -- A lost acknowledgement must never result in an automatic paid retry.
  body:=replace(body,$match$  if p_action='reserve' then$match$,$patch$
  if p_action in ('reply_dispatch','reply_cancel') then
    perform pg_advisory_xact_lock(9240027,case when p_mode='live' then 810 else 811 end);
    t:=clock_timestamp();
    learner_id:=(j->>'user')::uuid;
    select * into c from paco_finance.calls a where a.id=(j->>'id')::uuid
      and a.actor_hash=encode(sha256(convert_to('monmono:finance:v1:'||learner_id::text,'UTF8')),'hex')
      and a.operation=(j->>'operation')::uuid and a.operation=a.voice_session
      and a.mode=p_mode and a.gateway_scope=wallet and a.transport='gateway'
      and a.model='elevenlabs/eleven-v4' and a.step='speech' and a.technical='reserved'
      and a.reply_dispatched_at is null and a.generation_id is null
      and a.outcome='unknown' and a.actual is null for update;
    if not found then return '{"ok":false,"reason":"closed"}'; end if;
    if p_action='reply_cancel' then
      perform public.paco_gateway_action(p_mode,'settle',
        jsonb_build_object('id',c.id,'scope',wallet,'technical','unsent'));
      return public.paco_gateway_action(p_mode,'result',
        jsonb_build_object('id',c.id,'scope',wallet,'outcome','rejected'));
    end if;
    if model_name is distinct from c.model or tier_name is distinct from c.tier
      or (j->>'characters')::int is distinct from c.characters
      or c.at_time<=t-interval '30 seconds'
      or exists(select from public.paco_preferences where user_id=learner_id and written_only)
      then return '{"ok":false,"reason":"closed"}'; end if;
    perform 1 from paco_voice.control ctl where not ctl.stopped and not ctl.incident for share;
    if not found then return '{"ok":false,"reason":"closed"}'; end if;
    perform 1 from public.paco_reply_decisions d join public.profiles p on p.user_id=d.user_id
         join public.messages m on m.user_id=d.user_id and m.id=d.turn_id and m.role='assistant'
        where d.user_id=learner_id and d.operation=c.operation and d.outcome='requested'
          and not d.revoked and d.model=c.model and d.tier=c.tier and d.characters=c.characters
          and m.status='complete' and p.data->'profile' @> '{"ready":true,"ai":true}'::jsonb
        for share of d,p,m;
    if not found then return '{"ok":false,"reason":"closed"}'; end if;
    update paco_finance.calls set reply_dispatched_at=t where id=c.id;
    return jsonb_build_object('ok',true,'id',c.id);
  end if;

  if p_action='reserve' then$patch$);
  execute body;
end
$migration$;

-- If the acknowledgement of claim was lost, there is no server ticket to
-- cancel in memory. An unredeemed v4 ticket cannot be dispatched after 30 s.
-- Recover only such proven non-sends, even when they consumed the last credit.
do $recovery$
declare
  rpc regprocedure := 'public.paco_gateway_action(text,text,jsonb)'::regprocedure;
  body text := pg_get_functiondef(rpc);
  marker text := $match$  if p_action='report' then$match$;
begin
  set local lock_timeout = '3s';
  if strpos(body, marker)=0 or strpos(body,'reply_dispatch')=0 then
    raise exception 'paco_gateway_reservation_drift';
  end if;
  create index paco_reply_unissued on paco_finance.calls(mode,gateway_scope,at_time)
    where model='elevenlabs/eleven-v4' and transport='gateway' and operation=voice_session
      and technical='reserved' and reply_dispatched_at is null and generation_id is null
      and actual is null and outcome='unknown';
  execute replace(body,marker,$patch$
  if p_action in ('available','dashboard','reserve')
    and current_setting('transaction_read_only')='off'
    and current_setting('transaction_isolation') in ('read committed','read uncommitted')
    and exists (
      select from paco_finance.calls a where a.mode=p_mode and a.gateway_scope=wallet
        and a.model='elevenlabs/eleven-v4' and a.transport='gateway' and a.operation=a.voice_session
        and a.technical='reserved' and a.reply_dispatched_at is null and a.generation_id is null
        and a.actual is null and a.outcome='unknown' and a.at_time<=t-interval '2 minutes'
    ) then
    -- Repeat the proof after acquiring the ordinary dispatch lock. Skip busy
    -- checks instead of blocking a read behind active financial transactions.
    if pg_try_advisory_xact_lock(9240027,case when p_mode='live' then 810 else 811 end) then
      for reservation in
        select a.id from paco_finance.calls a where a.mode=p_mode and a.gateway_scope=wallet
          and a.model='elevenlabs/eleven-v4' and a.transport='gateway' and a.operation=a.voice_session
          and a.technical='reserved' and a.reply_dispatched_at is null and a.generation_id is null
          and a.actual is null and a.outcome='unknown' and a.at_time<=t-interval '2 minutes'
          order by a.at_time limit 10 for update skip locked
      loop
        perform public.paco_gateway_action(p_mode,'settle',
          jsonb_build_object('id',reservation,'scope',wallet,'technical','unsent'));
        perform public.paco_gateway_action(p_mode,'result',
          jsonb_build_object('id',reservation,'scope',wallet,'outcome','rejected'));
      end loop;
    end if;
  end if;
$patch$ || marker);
end
$recovery$;
