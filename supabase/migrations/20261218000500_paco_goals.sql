-- A decision belongs to an accepted assistant turn, never to an audio or quiz.
-- The latest projection is folded deterministically in lib/journal/goals.ts.
-- Keeping the prior revisions lets us remove one account of practice without
-- losing the independent proposal that preceded it.
create table public.paco_goal_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  turn uuid,
  role text not null default 'assistant' check(role='assistant'),
  at timestamptz not null default clock_timestamp(),
  lesson_date date,
  source_turn uuid,
  target uuid,
  goal_id uuid,
  goal text check(length(btrim(goal)) between 1 and 200),
  criterion text check(length(btrim(criterion)) between 1 and 200),
  chosen boolean not null default false,
  outcome text check(outcome in ('tried','success','retry','missed')),
  asked text check(asked in ('lesson','trial')),
  legacy boolean not null default false,
  unique(user_id,turn),
  foreign key(user_id,turn,role) references public.messages(user_id,id,role) on delete cascade,
  check((goal is null)=(criterion is null)),
  check((goal_id is not null)=(goal is not null or legacy)),
  check(target is not null or goal_id is not null),
  check(turn is not null or target is not null)
);
create index paco_goal_recent on public.paco_goal_events(user_id,id);
alter table public.paco_goal_events enable row level security;
revoke all on public.paco_goal_events from public,anon,authenticated,service_role;
grant select on public.paco_goal_events to authenticated,service_role;
create policy goal_owner on public.paco_goal_events for select to authenticated
  using(user_id=auth.uid());

-- Preserve only the last suggestion the former home could show. Keep a
-- reference, not another copy of a student's evidence. No chat is replayed.
insert into public.paco_goal_events(user_id,turn,at,goal_id,source_turn,lesson_date,legacy)
select p.user_id,m.id,m.created_at,gen_random_uuid(),m.id,d.date,true
from public.paco_preferences p
cross join lateral (select * from public.paco_days where user_id=p.user_id order by date desc limit 1) d
cross join lateral (
  select value from jsonb_array_elements(d.facts) with ordinality
  where value->>'result' not in ('note','feedback') order by ordinality desc limit 1
) f
join public.messages m on m.user_id=p.user_id and m.conversation_id=p.user_id
  and m.role='assistant' and m.status='complete' and m.id::text=f.value->>'turn'
where p.journal;

-- Include source corrections and erasure in the same journal transaction.
-- The original CAS, ownership, quotation and revision checks remain unchanged.
alter function public.paco_journal(uuid,text,jsonb) set schema paco_privacy;
revoke all on function paco_privacy.paco_journal(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function public.paco_journal(p_user uuid,p_action text,p_input jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not paco_privacy.paco_journal(p_user,p_action,p_input) then return false; end if;
  if p_action='forget' then
    delete from public.paco_goal_events where user_id=p_user;
  elsif p_action in ('edit','process') and
      (jsonb_array_length(p_input->'put')>0 or jsonb_array_length(p_input->'remove')>0 or p_input?'retract') then
    -- A disavowed, undated account has no day to delete. Only the immediately
    -- preceding accepted user turn may be retracted, never a provided goal ID.
    if p_action='process' and p_input?'retract' and p_input->>'invalidate'='true' then
      delete from public.paco_goal_events e where e.user_id=p_user and e.lesson_date is null
        and e.turn::text=p_input->>'retract' and e.turn=(
          select prior.id from public.messages prior join public.messages current_msg
            on current_msg.user_id=prior.user_id and current_msg.revision=prior.revision
            and current_msg.id=(p_input->>'turn')::uuid and current_msg.role='user'
          where prior.user_id=p_user and prior.conversation_id=p_user and prior.role='user'
            and prior.status='complete' and prior.created_at<current_msg.created_at
          order by prior.created_at desc limit 1
        );
    end if;

    -- A date-only clarification can link an initially undated story, or move
    -- it between civil days. Other replacements invalidate the prior inference.
    update public.paco_goal_events e set lesson_date=(d.value->>'date')::date,
      source_turn=(f.value->>'turn')::uuid
    from jsonb_array_elements(p_input->'put') d
    cross join lateral jsonb_array_elements(d.value->'facts') f
    where e.user_id=p_user and
      (coalesce(e.source_turn,e.turn)::text=f.value->>'turn' or
        (coalesce(e.source_turn,e.turn)::text=f.value->>'replaces'
          and (f.value?'practiceExcerpt' or (p_input->'moved') ? (f.value->>'replaces'))));

    delete from public.paco_goal_events e
    where e.user_id=p_user and e.lesson_date is not null
      and (e.lesson_date::text in (select value from jsonb_array_elements_text(p_input->'remove'))
        or e.lesson_date::text in (select value->>'date' from jsonb_array_elements(p_input->'put')))
      and not exists(
        select from public.paco_days d cross join lateral jsonb_array_elements(d.facts) f
        where d.user_id=e.user_id and d.date=e.lesson_date and f.value->>'turn'=e.source_turn::text
      );
    -- A manual edit of a removed proposal must never bring its text back.
    delete from public.paco_goal_events e where e.user_id=p_user and e.turn is null
      and not exists(select from public.paco_goal_events s where s.user_id=p_user
        and s.turn is not null and s.goal_id=e.target)
      and not exists(select from public.profiles u cross join lateral
        jsonb_array_elements(coalesce(u.data->'notes','[]')||coalesce(u.data->'lessons','[]')) n
        where u.user_id=p_user and n.value->>'id'=e.target::text);
  end if;
  return true;
end $$;

-- Removes manual events too, including when a legacy client deletes the
-- conversation directly or withdraws AI access with a profile update.
create function paco_privacy.clear_goals() returns trigger
  language plpgsql security definer set search_path='' as $$
begin
  delete from public.paco_goal_events where user_id=old.user_id;
  return old;
end $$;
create trigger paco_goals_forget after delete on public.conversations
  for each row execute function paco_privacy.clear_goals();
create trigger paco_goals_withdraw after update of journal on public.paco_preferences
  for each row when (not new.journal) execute function paco_privacy.clear_goals();

-- An explicit profile goal is read from the validated profile, never copied
-- into the journal. Remove overlays on an erased or rewritten profile goal.
create function paco_privacy.reconcile_profile_goals() returns trigger
  language plpgsql security definer set search_path='' as $$
declare
  changed text[];
begin
  update public.paco_preferences set epoch=epoch+1 where user_id=new.user_id;
  select array_agg(o.value->>'id') into changed
    from jsonb_array_elements(coalesce(old.data->'notes','[]')||coalesce(old.data->'lessons','[]')) o
    where not exists (
      select from jsonb_array_elements(coalesce(new.data->'notes','[]')||coalesce(new.data->'lessons','[]')) n
      where n.value->>'id'=o.value->>'id' and n.value->>'kind' is not distinct from o.value->>'kind'
        and coalesce(n.value->>'goal',n.value->>'text')=coalesce(o.value->>'goal',o.value->>'text')
    );
  if changed is not null then
    -- A profile edit can reuse an identifier. A previous report of success
    -- or a prior manual wording cannot apply to the rewritten priority.
    delete from public.paco_goal_events e where e.user_id=new.user_id
      and e.target::text=any(changed) and (e.goal_id is null or e.goal_id=e.target);
    -- A subsequent proposal in the very same turn has its own identity.
    update public.paco_goal_events e set target=null,outcome=null,asked=null
      where e.user_id=new.user_id and e.target::text=any(changed);
  end if;
  return new;
end $$;
create trigger paco_goals_profile after update of data on public.profiles
  for each row when (new.data->'notes' is distinct from old.data->'notes' or
    new.data->'lessons' is distinct from old.data->'lessons')
  execute function paco_privacy.reconcile_profile_goals();

-- Compare and swap at the same commit as the final answer. A stale snapshot
-- can never overwrite a later correction, consent boundary or assistant turn.
create function public.paco_goal_action(p_user uuid,p_action text,p_input jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  pref public.paco_preferences;
  rev integer;
  src public.messages;
  event jsonb:=p_input->'event';
  practice_day date;
  current_turn uuid;
begin
  select revision into rev from public.profiles where user_id=p_user
    and data#>>'{profile,ai}'='true' and data#>>'{profile,ready}'='true' for share;
  if p_action='finish' then
    -- Same lock order as erasure. Never wait for a conversation delete
    -- while holding the pending assistant row it is trying to remove.
    perform 1 from public.conversations where user_id=p_user and id=p_user for key share;
    current_turn:=(p_input->>'turn')::uuid;
    update public.messages set content=p_input->>'answer',status='complete'
      where user_id=p_user and conversation_id=p_user and id=current_turn and role='assistant'
        and status='pending' and created_at=(p_input->>'at')::timestamptz and revision=rev;
    if not found then return false; end if;
  elsif p_action<>'edit' or rev is distinct from (p_input->>'revision')::int then
    return false;
  end if;
  select * into pref from public.paco_preferences where user_id=p_user for update;
  if not found or not pref.journal or rev is null or pref.epoch is distinct from (p_input->>'epoch')::bigint
    then return p_action='finish'; end if;

  if p_action='finish' then
    select * into src from public.messages where user_id=p_user and conversation_id=p_user
      and id=current_turn and role='user' and status='complete' and revision=rev;
    if not found then return true; end if;
    select date into practice_day from public.paco_days d
      where user_id=p_user and exists(
        select from jsonb_array_elements(d.facts) f where f.value->>'turn'=current_turn::text
      ) order by date desc limit 1;
    if (pref.memory_since is not null and src.created_at<=pref.memory_since and not exists(
        select from public.paco_days where user_id=p_user and date=practice_day and version=pref.epoch
      )) or exists(select from public.paco_pending where user_id=p_user and id=current_turn)
      or exists(select from public.messages where user_id=p_user and conversation_id=p_user
        and role='user' and created_at>src.created_at) then return true; end if;
  end if;

  insert into public.paco_goal_events(user_id,turn,at,lesson_date,source_turn,target,
    goal_id,goal,criterion,chosen,outcome,asked)
  values(p_user,current_turn,coalesce(src.created_at,clock_timestamp()),practice_day,
    case when practice_day is not null then current_turn end,(event->>'target')::uuid,
    (event->>'goalId')::uuid,event->>'goal',event->>'criterion',
    coalesce((event->>'chosen')::boolean,false),event->>'outcome',event->>'asked')
  on conflict(user_id,turn) do nothing;
  if found then
    update public.paco_preferences set epoch=epoch+1,
      memory_since=case when p_action='edit' and event?'goal' then clock_timestamp() else memory_since end
      where user_id=p_user;
  end if;
  return true;
end $$;

revoke all on function paco_privacy.clear_goals(),paco_privacy.reconcile_profile_goals(),
  public.paco_journal(uuid,text,jsonb),public.paco_goal_action(uuid,text,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.paco_journal(uuid,text,jsonb),public.paco_goal_action(uuid,text,jsonb)
  to service_role;
notify pgrst,'reload schema';
