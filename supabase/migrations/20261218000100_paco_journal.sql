-- Only the accepted, final user row can enqueue evidence. No historical scan.
create table public.paco_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  written_only boolean not null default false,
  journal boolean not null default false,
  epoch bigint not null default 0,
  memory_since timestamptz
);
create table public.paco_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  version bigint not null,
  facts jsonb not null check(jsonb_typeof(facts)='array' and jsonb_array_length(facts) between 1 and 64),
  primary key(user_id,date)
);
create index paco_days_recent on public.paco_days(user_id,version desc);
create table public.paco_pending (
  seq bigint generated always as identity primary key,
  user_id uuid not null, id uuid not null, role text not null default 'user' check(role='user'),
  attempts smallint not null default 0 check(attempts between 0 and 3),
  unique(user_id,id),
  foreign key(user_id,id,role) references public.messages(user_id,id,role) on delete cascade
);
create index paco_pending_owner on public.paco_pending(user_id,seq);
alter table public.paco_preferences enable row level security;
alter table public.paco_days enable row level security;
alter table public.paco_pending enable row level security;
revoke all on public.paco_preferences,public.paco_days,public.paco_pending from public,anon,authenticated,service_role;
grant select on public.paco_preferences,public.paco_days,public.paco_pending to authenticated,service_role;
create policy preferences_owner on public.paco_preferences for select to authenticated using(user_id=auth.uid());
create policy days_owner on public.paco_days for select to authenticated using(user_id=auth.uid());
create policy pending_owner on public.paco_pending for select to authenticated using(user_id=auth.uid());

create function public.paco_enqueue() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.role='user' and new.status='complete' and new.conversation_id=new.user_id and exists (
    select from public.paco_preferences p join public.profiles u using(user_id)
    where p.user_id=new.user_id and p.journal and u.revision=new.revision
      and u.data#>>'{profile,ai}'='true' and u.data#>>'{profile,ready}'='true'
      and (p.memory_since is null or new.created_at>p.memory_since) for update of p
  ) then
    insert into public.paco_pending(user_id,id) values(new.user_id,new.id);
  end if;
  return new;
end $$;
create trigger paco_enqueue after insert on public.messages for each row execute function public.paco_enqueue();

-- Also covers a direct owner profile update through PostgREST.
create function public.paco_withdraw() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.data#>>'{profile,ai}'='true' and new.data#>>'{profile,ai}' is distinct from 'true' then
    update public.paco_preferences set journal=false,epoch=epoch+1,memory_since=clock_timestamp() where user_id=new.user_id;
    delete from public.paco_days where user_id=new.user_id;
    delete from public.paco_pending where user_id=new.user_id;
  end if;
  return new;
end $$;
create trigger paco_withdraw after update on public.profiles for each row execute function public.paco_withdraw();

-- The service compares a complete snapshot before applying its delta. A manual
-- edit invalidates every older uncommitted interpretation, including on retry.
create function public.paco_journal(p_user uuid,p_action text,p_input jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  prefs public.paco_preferences;
  item jsonb; fact jsonb; src public.messages;
  active_revision integer;
  first_turn public.paco_pending;
  changed boolean;
begin
  select revision into active_revision from public.profiles where user_id=p_user
    and data#>>'{profile,ai}'='true' and data#>>'{profile,ready}'='true' for share;
  if p_action='forget' then
    -- Lock in the same order as message insertion (conversation FK, then
    -- preferences). Erasure and the new memory boundary share one commit.
    perform 1 from public.conversations where user_id=p_user for update;
    insert into public.paco_preferences(user_id,epoch,memory_since)
      values(p_user,1,clock_timestamp())
      on conflict(user_id) do update set epoch=public.paco_preferences.epoch+1, memory_since=clock_timestamp();
    delete from public.paco_pending where user_id=p_user;
    delete from public.paco_days where user_id=p_user;
    delete from public.conversations where user_id=p_user;
    return true;
  end if;
  if p_action='settings' then
    if p_input->>'journal'='true' and active_revision is null then return false; end if;
    insert into public.paco_preferences(user_id) values(p_user) on conflict do nothing;
  end if;
  select * into prefs from public.paco_preferences where user_id=p_user for update;
  if not found then return false; end if;
  if p_action='settings' then
    changed:=p_input?'journal' and prefs.journal<>(p_input->>'journal')::boolean;
    if changed then
      delete from public.paco_pending where user_id=p_user;
      delete from public.paco_days where user_id=p_user;
    end if;
    update public.paco_preferences set
      written_only=coalesce((p_input->>'written_only')::boolean,written_only),
      journal=coalesce((p_input->>'journal')::boolean,journal),
      epoch=epoch+1, memory_since=case when changed then clock_timestamp() else memory_since end
      where user_id=p_user;
    return true;
  end if;
  if not prefs.journal or active_revision is null or prefs.epoch is distinct from (p_input->>'epoch')::bigint then return false; end if;
  if p_action in ('process','failed') then
    select * into first_turn from public.paco_pending where user_id=p_user and attempts<3 order by seq limit 1;
    if not found or first_turn.id is distinct from (p_input->>'turn')::uuid or first_turn.attempts>=3 then return false; end if;
    if p_action='failed' then
      update public.paco_pending set attempts=attempts+1 where seq=first_turn.seq;
      return true;
    end if;
    select * into strict src from public.messages where user_id=p_user and id=first_turn.id and role='user'
      and status='complete' and conversation_id=p_user;
    delete from public.paco_pending where seq=first_turn.seq;
    if src.revision<>active_revision then return false; end if;
  elsif p_action='edit' then
    if not exists(select from public.paco_days where user_id=p_user and date=(p_input->>'date')::date
      and version=(p_input->>'version')::bigint) then return false; end if;
    -- A pending observation may concern a different day. Do not lose that
    -- observation or accidentally replay it after editing this day.
    if exists(select from public.paco_pending where user_id=p_user and attempts<3)
      then return false; end if;
  else return false;
  end if;
  if jsonb_array_length(p_input->'put')>32 then raise exception 'journal_bound'; end if;
  for item in select value from jsonb_array_elements(p_input->'put') loop
    if (item->>'date')::date>(clock_timestamp() at time zone 'Europe/Paris')::date then raise exception 'journal_future'; end if;
    for fact in select value from jsonb_array_elements(item->'facts') loop
      -- Existing observations may move between days. Every newly quoted
      -- observation must reference exactly the pending user message.
      if not exists(
        select from public.paco_days d cross join lateral jsonb_array_elements(d.facts) old_fact
        where d.user_id=p_user and old_fact.value=fact
      ) then
        if p_action='edit' then
          if fact->>'turn' is not null then raise exception 'journal_manual'; end if;
        elsif (fact->>'turn')::uuid is distinct from src.id or (fact->>'revision')::int is distinct from src.revision
          or (fact->>'at')::timestamptz is distinct from src.created_at
          or coalesce(length(fact->>'excerpt'),0)=0 or strpos(src.content,fact->>'excerpt')=0 then
          raise exception 'journal_provenance';
        -- A date-only reply may refer to a preceding student account of
        -- practice. Both quotes must exist in the active consent interval.
        elsif fact ? 'practiceExcerpt' and not exists(
          select from public.messages m where m.user_id=p_user and m.conversation_id=p_user
            and m.role='user' and m.status='complete' and m.revision=src.revision
            and m.id=(fact->>'replaces')::uuid and m.created_at<src.created_at
            and m.created_at>=src.created_at-interval '30 minutes'
            and (prefs.memory_since is null or m.created_at>prefs.memory_since)
            and char_length(fact->>'practiceExcerpt') between 1 and 200
            and strpos(m.content,fact->>'practiceExcerpt')>0
        ) then raise exception 'journal_provenance';
        end if;
      end if;
    end loop;
  end loop;
  delete from public.paco_days where user_id=p_user and date in
    (select value::date from jsonb_array_elements_text(p_input->'remove'));
  insert into public.paco_days(user_id,date,version,facts)
    select p_user,(value->>'date')::date,prefs.epoch+1,value->'facts' from jsonb_array_elements(p_input->'put')
    on conflict(user_id,date) do update set version=excluded.version,facts=excluded.facts;
  update public.paco_preferences set epoch=epoch+1,
    memory_since=case when p_action='edit' or (p_input->>'invalidate')::boolean then clock_timestamp() else memory_since end
    where user_id=p_user;
  return true;
end $$;
revoke all on function public.paco_enqueue(),public.paco_withdraw(),public.paco_journal(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.paco_journal(uuid,text,jsonb) to service_role;
