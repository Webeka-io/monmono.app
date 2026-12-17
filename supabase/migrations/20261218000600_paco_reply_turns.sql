-- Les offres historiques et les dépenses restent consultables. Aucune
-- ancienne réponse écrite ne devient éligible lors de la migration.
do $migration$
begin
  set local lock_timeout = '4s';
  alter table public.paco_reply_decisions
    drop constraint paco_reply_decisions_pkey,
    add column model text not null default 'elevenlabs/eleven-flash-v2.5',
    add column characters integer not null default 0 check (characters>=0),
    add column completed_at timestamptz,
    add column replays integer not null default 0 check (replays>=0),
    add column revoked boolean not null default false,
    add column persistent boolean not null default false;

  -- The assistant turn replaces the calendar date in the primary key.
  alter table public.paco_reply_decisions
    drop constraint paco_reply_decisions_user_id_turn_id_key,
    add primary key (user_id,turn_id);
  update public.paco_reply_decisions d set
    revoked=true,
    completed_at=case when d.outcome in ('success','fallback') then d.listened_at end,
    -- Historical receipts take precedence. No guessed characters for lost text.
    characters=case when d.listened_at is not null then coalesce(
      (select c.characters from paco_finance.calls c where c.voice_session=d.operation
        and c.operation=d.operation and c.step='speech' order by c.at_time limit 1),
      (select char_length(normalize(btrim(m.content),NFC)) from public.messages m
        where m.user_id=d.user_id and m.id=d.turn_id and m.role='assistant' and m.status='complete'),
      0) else 0 end;
  alter table public.paco_reply_decisions alter column model set default 'elevenlabs/eleven-v4';
  create index paco_reply_period on public.paco_reply_decisions(user_id,listened_at)
    where listened_at is not null;

  create table public.paco_reply_replays (
    seq bigint generated always as identity primary key,
    user_id uuid not null, turn_id uuid not null,
    requested_at timestamptz not null default clock_timestamp(),
    foreign key (user_id,turn_id) references public.paco_reply_decisions(user_id,turn_id) on delete cascade
  );
  create index paco_reply_replay_period on public.paco_reply_replays(requested_at,seq);
  create index paco_reply_replay_owner on public.paco_reply_replays(user_id,turn_id);
  alter table public.paco_reply_replays enable row level security;
  revoke all on public.paco_reply_replays from public,anon,authenticated,service_role;
  grant select on public.paco_reply_replays to service_role;

  -- Private Supabase PostgreSQL storage, outside PostgREST schemas. One
  -- bounded MP3 (never microphone audio) per surviving assistant message.
  -- No signed URL or object-store cleanup race. The same transaction commits
  -- the bytes and the generation, and removes both access and bytes on erasure.
  create table paco_voice.reply_audio (
    user_id uuid not null, turn_id uuid not null,
    role text not null default 'assistant' check (role='assistant'),
    mp3 bytea not null check(octet_length(mp3) between 1 and 1000000),
    primary key(user_id,turn_id),
    foreign key(user_id,turn_id,role) references public.messages(user_id,id,role) on delete cascade,
    foreign key(user_id,turn_id) references public.paco_reply_decisions(user_id,turn_id) on delete cascade
  );
  create table paco_voice.reply_limits (
    paid boolean primary key,
    generations integer not null check (generations>=0),
    characters integer not null check (characters>=0),
    enabled boolean not null default true
  );
  insert into paco_voice.reply_limits(paid,generations,characters)
    values (false,5,1000),(true,200,30000);
  alter table paco_voice.reply_audio enable row level security;
  alter table paco_voice.reply_limits enable row level security;
  revoke all on paco_voice.reply_audio,paco_voice.reply_limits
    from public,anon,authenticated,service_role,paco_worker,paco_make,paco_admin;
end
$migration$;

create function paco_voice.revoke_replies() returns trigger
  language plpgsql security definer set search_path='' as $$
declare
  owner_id uuid:=case when tg_op='INSERT' then new.user_id else old.user_id end;
  turns uuid[];
  other_facts jsonb:='[]';
begin
  if tg_table_name='messages' then
    -- Completion of a pending row is not a correction.
    if old.status<>'complete' then return null; end if;
    turns:=array[old.id];
  elsif tg_table_name='paco_goal_events' then
    if old.turn is null then return null; end if;
    turns:=array[old.turn];
  elsif tg_table_name='paco_days' then
    if tg_op='UPDATE' then other_facts:=new.facts; end if;
    select array_agg(distinct src::uuid) into turns
      from jsonb_array_elements(old.facts) f,
        lateral (values(f->>'turn'),(f->>'replaces')) s(src)
      where src is not null and not exists(
        select from jsonb_array_elements(other_facts) kept where kept=f);
    if turns is null then return null; end if;
  elsif tg_table_name='paco_preferences' then
    if tg_op='INSERT' and not new.written_only then return null; end if;
    if tg_op='UPDATE' and not ((new.written_only and not old.written_only)
      or (old.journal and not new.journal)) then return null; end if;
  elsif tg_table_name='profiles' then
    if tg_op='UPDATE' and new.data->'profile' @> '{"ready":true,"ai":true}'::jsonb then return null; end if;
  end if;
  update public.paco_reply_decisions d set revoked=true
    where d.user_id=owner_id and not d.revoked and (turns is null or d.turn_id=any(turns));
  delete from paco_voice.reply_audio a where a.user_id=owner_id and (turns is null or a.turn_id=any(turns));
  return null;
end $$;
revoke all on function paco_voice.revoke_replies() from public,anon,authenticated,service_role;
create trigger paco_reply_message after update of content,status or delete on public.messages
  for each row execute function paco_voice.revoke_replies();
create trigger paco_reply_day after update or delete on public.paco_days
  for each row execute function paco_voice.revoke_replies();
create trigger paco_reply_preferences after insert or update or delete on public.paco_preferences
  for each row execute function paco_voice.revoke_replies();
create trigger paco_reply_goal after delete on public.paco_goal_events
  for each row execute function paco_voice.revoke_replies();
create trigger paco_reply_profile after update or delete on public.profiles
  for each row execute function paco_voice.revoke_replies();

-- Only the service can request this operation. Keep the existing function
-- signature and grants. No authorisation, model, text or clock from the client.
create or replace function public.paco_reply_action(p_user uuid,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  turn uuid:=(p_input->>'id')::uuid;
  env text:=p_input->>'mode';
  simulated boolean:=coalesce(env='test' and p_input->'mock'='true'::jsonb,false);
  moment timestamptz;
  prefs public.paco_preferences;
  d public.paco_reply_decisions;
  limits paco_voice.reply_limits;
  enabled boolean;
  can_keep boolean;
  allowed boolean;
  rights jsonb;
  tier_name text;
  period_start timestamptz;
  period_end timestamptz;
  used int;
  used_chars bigint;
  cap int:=(p_input->>'rate')::int;
  max_rows int:=case when p_input->>'history'='30' then 30 else 6 end;
  eligible boolean;
  answer text;
  bytes bytea;
  receipt jsonb;
  states jsonb;
begin
  if p_user is null or p_action is null or p_action not in
     ('allowed','configured','balance','offer','available','claim','active','finish') then
    raise exception 'reply_command';
  end if;
  if current_setting('transaction_isolation') not in ('read committed','read uncommitted') then
    raise exception 'reply_requires_fresh_snapshot';
  end if;
  -- Same ordering as the finance ledger, never held during a network call.
  if p_action='claim' and not simulated then
    perform pg_advisory_xact_lock(9240027,case when env='live' then 810 else 811 end);
  end if;
  perform pg_advisory_xact_lock(hashtextextended('reply:'||p_user,0));
  moment:=clock_timestamp();
  if p_action='allowed' then
    return jsonb_build_object('allowed',not exists(
      select from public.paco_preferences where user_id=p_user and written_only));
  end if;

  -- A failed or timed-out dispatch always closes this operation permanently.
  -- Only student quota is released. No modification of finance receipts here.
  if p_action='finish' and p_input->'success' is distinct from 'true'::jsonb then
    update public.paco_reply_decisions set outcome='fallback',completed_at=moment
      where user_id=p_user and operation=(p_input->>'operation')::uuid and outcome='requested';
    return '{}';
  end if;

  perform 1 from public.entitlements where user_id=p_user for share;
  rights:=billing_private.quota_engine(p_user,jsonb_build_object(
    'action','period','mode',env,'pilot',p_input->'pilot'),moment);
  tier_name:=rights->>'tier';
  if tier_name is distinct from p_input->>'tier' then return '{}'; end if;
  if tier_name<>'free' then
    period_start:=(rights->>'start')::timestamptz;
    period_end:=(rights->>'end')::timestamptz;
  end if;
  select * into strict limits from paco_voice.reply_limits where paid=(tier_name<>'free') for share;
  perform 1 from paco_voice.control where not stopped and not incident for share;
  enabled:=found and limits.enabled;
  if p_action='configured' then
    return jsonb_build_object('allowed',enabled and (simulated or
      paco_finance.reply_funded(env,p_input->>'scope',moment,1,p_input->'budget')));
  end if;

  if p_action in ('claim','available','balance','offer') then
    -- Worker disappeared before finish. Never authorize a retry for this ID.
    update public.paco_reply_decisions set outcome='fallback',completed_at=moment
      where user_id=p_user and outcome='requested' and listened_at<=moment-interval '2 minutes'
        and model='elevenlabs/eleven-v4';
    select count(*),coalesce(sum(x.characters),0) into used,used_chars
      from public.paco_reply_decisions x where x.user_id=p_user and x.listened_at is not null
        and (x.outcome='success' or (x.outcome='requested' and x.model='elevenlabs/eleven-v4'))
        and case when tier_name='free' then x.tier='free'
          else x.tier in ('pilot','premium') and x.listened_at>=period_start and x.listened_at<period_end end;
    if p_action='balance' then
      return jsonb_build_object('tier',tier_name,'start',period_start,'end',period_end,
        'count',used,'characters',used_chars,'countLimit',limits.generations,'characterLimit',limits.characters);
    end if;
  end if;

  perform 1 from public.profiles where user_id=p_user
    and data->'profile' @> '{"ready":true,"ai":true}'::jsonb for share;
  allowed:=found and enabled;
  select * into prefs from public.paco_preferences where user_id=p_user for share;
  allowed:=allowed and not coalesce(prefs.written_only,false);
  can_keep:=coalesce(prefs.journal,false);
  if p_action='available' then
    if not allowed then return '{}'; end if;
    select coalesce(jsonb_object_agg(x.turn_id,case
      when x.outcome='success' then case when x.persistent then 'ready' else 'cached' end
      when x.outcome='offered' and (used>=limits.generations or used_chars+x.characters>limits.characters)
        then 'quota'
      when x.persistent then 'available' else 'session' end),'{}') into states
      from public.paco_reply_decisions x join (
        select id,role,status from public.messages where user_id=p_user and conversation_id=p_user
          order by created_at desc,role limit max_rows
      ) m on m.id=x.turn_id and m.role='assistant' and m.status='complete'
      where x.user_id=p_user and x.offered and not x.revoked and (not x.persistent or can_keep)
        and x.turn_id in (select value::uuid from jsonb_array_elements_text(p_input->'ids'))
        and ((x.outcome='success' and (not x.persistent or exists(
          select from paco_voice.reply_audio f where f.user_id=p_user and f.turn_id=x.turn_id)))
          or x.outcome='requested'
          or (x.outcome='offered' and (simulated or paco_finance.reply_funded(
            env,p_input->>'scope',moment,x.characters,p_input->'budget'))));
    return jsonb_build_object('voices',states);
  end if;

  -- Lock both final messages in the authenticated account. Restrict UUID
  -- lookups to exactly the same history window as GET /api/chat.
  -- Exact JavaScript trim whitespace, then NFC (same bytes as the SDK).
  select normalize(btrim(a.content, U&'\0009\000a\000b\000c\000d\0020\00a0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200a\2028\2029\202f\205f\3000\feff'), NFC) into answer
    from public.messages a join public.messages u using(user_id,conversation_id,id)
    where a.user_id=p_user and a.conversation_id=p_user and a.id=turn
      and (p_action<>'offer' or prefs.memory_since is null or a.created_at>prefs.memory_since)
      and a.role='assistant' and a.status='complete' and u.role='user' and u.status='complete'
      and a.id in (select id from public.messages where user_id=p_user and conversation_id=p_user
        order by created_at desc,role limit max_rows)
    for share of a,u;
  if not found then return '{}'; end if;
  if p_action='offer' then
    eligible:=coalesce(allowed and p_input->'eligible'='true'::jsonb
      and char_length(answer) between 1 and 300 and char_length(answer)=(p_input->>'characters')::int
      and (simulated or paco_finance.reply_funded(env,p_input->>'scope',moment,char_length(answer),p_input->'budget')),false);
    insert into public.paco_reply_decisions(user_id,practice_day,turn_id,tier,offered,outcome,characters,persistent)
      values(p_user,(moment at time zone 'Europe/Paris')::date,turn,tier_name,eligible,
        case when eligible then 'offered' else 'text' end,case when eligible then char_length(answer) else 0 end,
        eligible and can_keep)
      on conflict (user_id,turn_id) do nothing;
    if not found or not eligible then return '{}'; end if;
    return jsonb_build_object('state',case
      when used>=limits.generations or used_chars+char_length(answer)>limits.characters then 'quota'
      when can_keep then 'available' else 'session' end);
  end if;

  select * into d from public.paco_reply_decisions x
    where x.user_id=p_user and x.turn_id=turn for update;
  if not found or not allowed or d.revoked or not d.offered or (d.persistent and not can_keep)
    or d.model<>'elevenlabs/eleven-v4' or d.characters<>char_length(answer)
    then return '{}'; end if;
  if p_action in ('active','finish') then
    if d.operation is distinct from (p_input->>'operation')::uuid or d.tier<>tier_name
      or d.outcome<>'requested' then return '{}'; end if;
    if p_action='active' then return '{"allowed":true}'; end if;
    if d.persistent then
      if length(p_input->>'audio') not between 1 and 1333336 then return '{}'; end if;
      bytes:=decode(p_input->>'audio','base64');
      insert into paco_voice.reply_audio(user_id,turn_id,mp3) values(p_user,turn,bytes);
    end if;
    update public.paco_reply_decisions set outcome='success',completed_at=moment
      where user_id=p_user and turn_id=turn;
    return jsonb_build_object('allowed',true,'persistent',d.persistent);
  end if;

  if d.outcome='success' then
    if d.persistent then
      select mp3 into bytes from paco_voice.reply_audio where user_id=p_user and turn_id=turn;
      if not found then return '{}'; end if;
    end if;
    insert into public.paco_reply_replays(user_id,turn_id) values(p_user,turn);
    update public.paco_reply_decisions set replays=replays+1 where user_id=p_user and turn_id=turn;
    if d.persistent then return jsonb_build_object('audio',encode(bytes,'base64')); end if;
    return '{"cached":true}';
  end if;
  if d.outcome='requested' then return '{"pending":true}'; end if;
  if d.outcome<>'offered' then return '{}'; end if;
  if used>=limits.generations or used_chars+d.characters>limits.characters then return '{"quota":true}'; end if;
  if cap is null or cap not between 1 and 60 or
    (select count(*) from public.paco_reply_decisions where user_id=p_user
      and listened_at>moment-interval '1 minute')>=cap then return '{}'; end if;

  -- One atomic reservation for the student counters and the financial caps.
  -- Failure rolls back the quota, the state transition and the financial hold.
  update public.paco_reply_decisions set listened_at=moment,outcome='requested',tier=tier_name
    where user_id=p_user and turn_id=turn;
  if not simulated then
    receipt:=public.paco_gateway_action(env,'reserve',jsonb_build_object(
      'user',p_user,'session',d.operation,'operation',d.operation,'tier',tier_name,
      'feature','voice','bucket','voice','step','speech','model',d.model,
      'serviceTier','standard','characters',d.characters,'scope',p_input->>'scope',
      'replyBudget',p_input->'budget','caps',p_input->'caps'));
    if receipt->>'ok' is distinct from 'true' or receipt->>'id' is null then
      raise exception 'reply_unfunded';
    end if;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('operation',d.operation,'text',answer,
    'reservation',receipt->>'id','persistent',d.persistent));
end $$;
revoke all on function public.paco_reply_action(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.paco_reply_action(uuid,text,jsonb) to service_role;

-- The public plans comparison consumes exactly the two enforced limits.
-- No student data and no operator-controlled generation switches in the view.
create or replace function public.paco_reply_limits() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_agg(jsonb_build_object(
    'paid',paid,'generations',generations,'characters',characters) order by paid)
  from paco_voice.reply_limits
$$;
revoke all on function public.paco_reply_limits() from public,anon,authenticated;
grant execute on function public.paco_reply_limits() to service_role;
notify pgrst,'reload schema';
