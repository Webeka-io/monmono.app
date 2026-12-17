-- A decision is not a paid operation. A generated operation UUID is separate
-- from the chat UUID, so no client value can collide with an existing charge.
do $replies$
declare
  rpc regprocedure := 'public.paco_gateway_action(text,text,jsonb)'::regprocedure;
  body text;
begin
  set local lock_timeout = '3s';
  if (select md5(prosrc) from pg_proc where oid=rpc) is distinct from '82c05ea54e2fc1123158032340f039c2'
    then raise exception 'paco_gateway_reservation_drift'; end if;

  if to_regclass('paco_voice.paco_reply_decisions') is not null then
    -- Reinstall after an isolated rollback. Keep the lifetime and daily caps.
    alter table paco_voice.paco_reply_decisions set schema public;
  else
    create table public.paco_reply_decisions (
      user_id uuid not null references auth.users(id) on delete cascade,
      practice_day date not null,
      turn_id uuid not null,
      operation uuid not null unique default gen_random_uuid(),
      tier text check (tier in ('free','pilot','premium')),
      offered boolean not null,
      listened_at timestamptz,
      outcome text not null check (outcome in ('text','offered','requested','success','fallback')),
      primary key(user_id,practice_day), unique(user_id,turn_id),
      check (not offered or tier is not null),
      check (offered=(outcome<>'text'))
    );
    create index paco_reply_month on public.paco_reply_decisions(practice_day,user_id) where offered;
  end if;
  alter table public.paco_reply_decisions enable row level security;
  revoke all on public.paco_reply_decisions from public,anon,authenticated,service_role;
  grant select on public.paco_reply_decisions to service_role;
  grant select(user_id,practice_day,turn_id,offered,listened_at,outcome) on public.paco_reply_decisions to authenticated;
  create policy replies_owner on public.paco_reply_decisions for select to authenticated using (user_id=auth.uid());

  -- Same actor-independent conservative exposure as the Gateway ledger.
  -- Rechecked under the existing global budget lock before the actual dispatch.
  create function paco_finance.reply_funded(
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
      or daily<=0 or chars is null or chars not between 1 and 200 then return false; end if;
    select * into price from paco_finance.rates r where r.mode=env and r.transport='gateway'
      and r.gateway_scope=wallet and r.gateway_model='elevenlabs/eleven-flash-v2.5'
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
  revoke all on function paco_finance.reply_funded(text,text,timestamptz,int,jsonb)
    from public,anon,authenticated,service_role;

  create function public.paco_reply_action(p_user uuid,p_action text,p_input jsonb)
  returns jsonb language plpgsql security definer set search_path='' as $action$
  declare
    moment timestamptz;
    today date;
    tier_name text:=p_input->>'tier';
    turn uuid:=(p_input->>'id')::uuid;
    allowed boolean;
    eligible boolean;
    chance integer;
    chosen boolean:=false;
    choice public.paco_reply_decisions;
    answer text;
  begin
    if p_user is null or p_action not in ('allowed','draw','claim','available','finish') then
      raise exception 'reply_command';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('reply:'||p_user,0));
    moment:=clock_timestamp();
    today:=(moment at time zone 'Europe/Paris')::date;

    if p_action='finish' then
      update public.paco_reply_decisions set outcome=case when p_input->'success'='true'::jsonb then 'success' else 'fallback' end
        where user_id=p_user and operation=(p_input->>'operation')::uuid and outcome='requested';
      return '{}';
    end if;
    allowed:=not exists(select from public.paco_preferences where user_id=p_user and written_only);
    if p_action='allowed' then return jsonb_build_object('allowed',allowed); end if;
    allowed:=allowed and exists(select from public.profiles where user_id=p_user
      and data->'profile' @> '{"ready":true,"ai":true}'::jsonb);
    select * into choice from public.paco_reply_decisions where user_id=p_user and practice_day=today for update;
    if p_action='draw' then
      if found or exists(select from public.paco_reply_decisions where user_id=p_user and turn_id=turn)
        then return '{}'; end if;
    else
      if not found or not allowed or choice.outcome<>'offered'
        or (tier_name is not null and choice.tier<>tier_name)
        or (p_action='claim' and (turn is distinct from choice.turn_id or tier_name is null))
        then return '{}'; end if;
      turn:=choice.turn_id;
    end if;

    -- The API never accepts arbitrary text. Do not copy the question or
    -- answer into telemetry. A deleted pair cannot be replayed.
    select a.content into answer from public.messages a join public.messages u
       on u.user_id=a.user_id and u.conversation_id=a.conversation_id and u.id=a.id
      where a.user_id=p_user and a.conversation_id=p_user and a.id=turn
        and u.role='user' and u.status='complete' and a.role='assistant' and a.status='complete'
        and (a.created_at at time zone 'Europe/Paris')::date=today;
    if not found then return '{}'; end if;
    if p_action='available' and tier_name is null then return jsonb_build_object('id',turn); end if;

    eligible:=allowed and tier_name is not null and paco_finance.reply_funded(
       p_input->>'mode',p_input->>'scope',moment,char_length(answer),p_input->'budget');
    if p_action='draw' then
      if eligible and
        (tier_name<>'free' or not exists(select from public.paco_reply_decisions
           where user_id=p_user and tier='free' and offered))
        and (select count(*) from public.paco_reply_decisions where user_id=p_user and offered
          and practice_day>=date_trunc('month',today::timestamp)::date)<8 then
        chance:=(case when exists(select from public.paco_reply_decisions where user_id=p_user and tier is not null)
          then p_input->>'next' else p_input->>'first' end)::int;
        if chance between 1 and 100 then chosen:=random()*100<chance; end if;
      end if;
      insert into public.paco_reply_decisions(user_id,practice_day,turn_id,tier,offered,outcome)
        values(p_user,today,turn,case when eligible then tier_name end,chosen,case when chosen then 'offered' else 'text' end);
      return '{}';
    end if;
    if eligible is not true then return '{}'; end if;
    if p_action='available' then return jsonb_build_object('id',turn); end if;
    update public.paco_reply_decisions set listened_at=moment,outcome='requested'
      where user_id=p_user and practice_day=today;
    return jsonb_build_object('operation',choice.operation,'text',answer);
  end
  $action$;
  revoke all on function public.paco_reply_action(uuid,text,jsonb) from public,anon,authenticated;
  grant execute on function public.paco_reply_action(uuid,text,jsonb) to service_role;

  -- Only replace the proof for this one type of reservation. Keep pricing,
  -- owner hash, global / voice caps, USD trigger and reconciliation intact.
  body:=pg_get_functiondef(rpc);
  execute replace(body, $match$    if feature_name='voice' then$match$, $branch$    -- begin daily reply
    if feature_name='voice' and exists(
       select from public.paco_preferences where user_id=learner_id and written_only
    ) then return '{"ok":false,"reason":"closed"}'; end if;
    if feature_name='voice' and j ? 'replyBudget' then
      perform 1 from paco_voice.control ctl where not ctl.stopped and not ctl.incident for share;
      if not found or op<>session_id or task<>'speech' or step_num<>1 or attempt_num<>1
        or not paco_finance.reply_funded(p_mode,wallet,t,chars,j->'replyBudget')
        then return '{"ok":false,"reason":"closed"}'; end if;
      perform 1 from public.paco_reply_decisions d join public.profiles p on p.user_id=d.user_id
         join public.messages m on m.user_id=d.user_id and m.id=d.turn_id and m.role='assistant'
        where d.user_id=learner_id and d.operation=op and d.outcome='requested' and d.tier=tier_name
          and d.practice_day=(t at time zone 'Europe/Paris')::date and d.listened_at>t-interval '30 seconds'
          and m.status='complete' and p.data->'profile' @> '{"ready":true,"ai":true}'::jsonb
        for share of d,p,m;
    elsif feature_name='voice' then -- end daily reply$branch$);
end
$replies$;
