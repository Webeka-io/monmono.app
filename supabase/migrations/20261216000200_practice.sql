-- Extensions V2. Aucune réécriture des profils, des essais V1 ou du Studio.
create table public.practice_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('oral','programme','manoeuvre','examen','settings')),
  revision integer not null check (revision > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 32768),
  complete boolean not null,
  updated_at timestamptz not null default now(),
  unique (user_id,id,kind)
);
create index practice_sessions_recent on public.practice_sessions(user_id,updated_at desc,id);

-- Une réponse est ajoutée une seule fois. L'autocorrection est un fait distinct.
create table public.practice_attempts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('oral','programme','manoeuvre','examen','settings')),
  session_id uuid,
  item_id text not null check (char_length(item_id) between 1 and 128),
  version text not null check (char_length(version) between 1 and 128),
  objective_id text check (char_length(objective_id) between 1 and 128),
  correct boolean,
  assisted boolean not null,
  details jsonb not null check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 8192),
  review boolean not null,
  created_at timestamptz not null default now(),
  check (kind <> 'oral' or session_id is not null),
  foreign key (user_id,session_id,kind) references public.practice_sessions(user_id,id,kind) on delete cascade,
  unique (user_id,id)
);
create index practice_by_session on public.practice_attempts(user_id,session_id);
create index practice_recent on public.practice_attempts(user_id,created_at desc,id);

create table public.practice_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  days integer[] not null,
  check (cardinality(days) between 0 and 4 and array_position(days,null) is null
    and (cardinality(days) = 0 or (array_lower(days,1) = 1 and days[1] >= 1
      and days[cardinality(days)] <= 365 and (days[2] is null or days[1] < days[2])
      and (days[3] is null or days[2] < days[3]) and (days[4] is null or days[3] < days[4]))))
);

create table public.practice_reminders (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  kind text not null,
  objective_id text,
  error_id uuid not null,
  level integer not null check (level between 0 and 3),
  last_day date not null,
  due date not null check (due > last_day),
  primary key(user_id,item_id),
  foreign key (user_id,error_id) references public.practice_attempts(user_id,id) on delete cascade
);
create index practice_due on public.practice_reminders(user_id,due,item_id);

-- Aucun événement de mesure sans consentement au moment de la réponse.
-- La référence d'une erreur revue n'est conservée que si elle aussi a été mesurée.
create table public.practice_quality (
  user_id uuid not null,
  id uuid not null,
  recommended boolean not null,
  review_of uuid,
  primary key(user_id,id),
  foreign key (user_id,id) references public.practice_attempts(user_id,id) on delete cascade,
  foreign key (user_id,review_of) references public.practice_quality(user_id,id) on delete cascade
);

-- Contrôle de concurrence uniquement. Ni saisie, ni clé d'API, ni contenu de correction.
create table public.practice_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  digest bytea not null,
  revision integer,
  primary key (user_id,id)
);
create table public.practice_oral_locks (
  user_id uuid not null,
  session_id uuid not null,
  kind text not null default 'oral' check(kind = 'oral'),
  revision integer not null,
  request_id uuid not null,
  lease uuid not null default gen_random_uuid(),
  expires_at timestamptz not null default now() + interval '3 minutes',
  primary key(user_id,session_id,revision),
  unique (user_id,request_id),
  foreign key (user_id,session_id,kind) references public.practice_sessions(user_id,id,kind) on delete cascade
);

alter table public.practice_sessions enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.practice_preferences enable row level security;
alter table public.practice_reminders enable row level security;
alter table public.practice_quality enable row level security;
alter table public.practice_requests enable row level security;
alter table public.practice_oral_locks enable row level security;

revoke all on public.practice_sessions,public.practice_attempts,public.practice_preferences,
  public.practice_reminders,public.practice_quality,public.practice_requests,
  public.practice_oral_locks from public,anon,authenticated,service_role;
grant select,insert,delete on public.practice_sessions,public.practice_attempts,
  public.practice_preferences,public.practice_reminders,public.practice_quality,
  public.practice_requests,public.practice_oral_locks to service_role;
grant update on public.practice_sessions,public.practice_preferences,public.practice_reminders to service_role;
grant update (review_of) on public.practice_quality to service_role;
grant update (expires_at) on public.practice_oral_locks to service_role;

-- Même une lecture PostgREST directe ou un export respecte l'embargo de l'examen blanc.
-- Les clés techniques et les verrous n'ont aucun droit élève.
grant select on public.practice_sessions,public.practice_attempts,public.practice_preferences,
  public.practice_reminders,public.practice_quality to authenticated;
create policy practice_sessions_read on public.practice_sessions for select to authenticated
  using ((select auth.uid()) = user_id and (kind <> 'oral' or complete));
create policy practice_attempts_read on public.practice_attempts for select to authenticated
  using ((select auth.uid()) = user_id and (kind <> 'oral' or exists (
    select 1 from public.practice_sessions s
     where s.id = session_id and s.user_id = (select auth.uid()) and s.complete
  )));
create policy practice_preferences_read on public.practice_preferences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy practice_reminders_read on public.practice_reminders for select to authenticated
  using ((select auth.uid()) = user_id);
create policy practice_quality_read on public.practice_quality for select to authenticated
  using ((select auth.uid()) = user_id and exists (
    select 1 from public.practice_attempts a
     where a.id = practice_quality.id and a.user_id = (select auth.uid())
  ));

-- Les profils V1 restent modifiables sous RLS. Purger aussi les mesures V2
-- lors d'un retrait direct par un élève, dans la même transaction.
create function public.purge_practice_quality() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.practice_quality where user_id = old.user_id;
  return new;
end;
$$;
revoke all on function public.purge_practice_quality() from public,anon,authenticated,service_role;
create trigger practice_opt_out after update of data on public.profiles
  for each row when (old.data #> '{profile,analytics}' = 'true'::jsonb
    and new.data #> '{profile,analytics}' is distinct from 'true'::jsonb)
  execute function public.purge_practice_quality();

-- Une seule réservation de modèle par étape, même si la génération échoue.
-- La fin du bail autorise uniquement la correction manuelle sur cette révision.
create function public.lock_practice_oral(p_user uuid,p_session uuid,p_revision integer,p_request uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  token uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('practice:' || p_user::text,0));
  if not exists (
    select 1 from public.practice_sessions where user_id = p_user and id = p_session
      and kind = 'oral' and revision = p_revision and not complete
  ) or exists (
    select 1 from public.practice_requests where user_id = p_user and id = p_request
  ) then return null; end if;
  insert into public.practice_oral_locks(user_id,session_id,revision,request_id)
    values (p_user,p_session,p_revision,p_request)
    on conflict do nothing returning lease into token;
  return token;
end;
$$;

create function public.set_practice_days(p_user uuid,p_days integer[])
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('practice:' || p_user::text,0));
  insert into public.practice_preferences(user_id,days) values(p_user,p_days)
    on conflict(user_id) do update set days = excluded.days;
  if cardinality(p_days) > 0 then
    update public.practice_reminders
       set level = least(level,cardinality(p_days)-1),
           due = last_day + p_days[least(level+1,cardinality(p_days))]
                        - coalesce(p_days[least(level,cardinality(p_days)-1)],0)
     where user_id = p_user;
  end if;
end;
$$;

create function public.forget_practice(p_user uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('practice:' || p_user::text,0));
  -- Les réponses liées, verrous, mesures et rappels suivent les clés étrangères.
  delete from public.practice_sessions where user_id = p_user;
  delete from public.practice_attempts where user_id = p_user;
  delete from public.practice_preferences where user_id = p_user;
  delete from public.practice_requests where user_id = p_user;
end;
$$;

-- Commande atomique du serveur. L'identité et les corrections proviennent des routes
-- authentifiées. Le verrou est partagé par les écritures, l'oubli et le réglage des jours.
create function public.write_practice(p_user uuid,p_command jsonb,p_measure boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  req uuid := (p_command->>'requestId')::uuid;
  fingerprint bytea := sha256(convert_to((p_command - 'lease')::text,'UTF8'));
  previous public.practice_requests%rowtype;
  s jsonb := p_command->'session';
  a jsonb := p_command->'attempt';
  sid uuid := (s->>'id')::uuid;
  aid uuid := (a->>'id')::uuid;
  expected integer := (s->>'revision')::integer;
  token uuid := (p_command->>'lease')::uuid;
  locked public.practice_oral_locks%rowtype;
  new_revision integer;
  measure boolean;
  step public.practice_attempts%rowtype;
  pending public.practice_reminders%rowtype;
  days integer[];
  today date := (now() at time zone 'Europe/Paris')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('practice:' || p_user::text,0));
  select * into previous from public.practice_requests where user_id = p_user and id = req;
  if found then
    if previous.digest <> fingerprint then
      raise exception 'practice_conflict' using errcode = 'PT409';
    end if;
    return jsonb_build_object('duplicate',true,'revision',previous.revision);
  end if;
  if (s is null and a is null) or (token is not null and s is null) or
     (a is not null and (
       (a->>'sessionId')::uuid is distinct from sid
       or (s is not null and a->>'kind' is distinct from s->>'kind')
     )) then
    raise exception 'practice_input' using errcode = 'PT400';
  end if;

  if s is not null then
    select * into locked from public.practice_oral_locks
     where user_id = p_user and session_id = sid and revision = expected and expires_at > now();
    if (found and (locked.lease is distinct from token or locked.request_id <> req))
       or (not found and token is not null) then
      raise exception 'practice_locked' using errcode = 'PT409';
    end if;
    if expected = 0 then
      insert into public.practice_sessions(user_id,id,kind,revision,state,complete)
      values(p_user,sid,s->>'kind',1,s->'state',(s->>'complete')::boolean)
      returning revision into new_revision;
    else
      update public.practice_sessions
       set state = s->'state', revision = revision + 1,
           updated_at = clock_timestamp(), complete = (s->>'complete')::boolean
       where user_id = p_user and id = sid and revision = expected and kind = s->>'kind'
         and (kind <> 'oral' or not complete)
       returning revision into new_revision;
      if not found then raise exception 'practice_conflict' using errcode = 'PT409'; end if;
    end if;
  end if;

  if a is not null then
    insert into public.practice_attempts (
      user_id,id,session_id,kind,item_id,version,objective_id,correct,assisted,details,review
    ) values (
      p_user,aid,sid,a->>'kind',a->>'itemId',a->>'version',a->>'objectiveId',
      (a->>'correct')::boolean,(a->>'assisted')::boolean,a->'details',
      coalesce((p_command->>'review')::boolean,false)
    );
    -- Contrôle au moment de la mesure. La relecture sous verrou empêche une
    -- insertion concurrente après retrait de l'accord.
    if p_measure and a->>'kind' in ('programme','oral')
       and a->>'correct' is not null and a->>'itemId' not like 'geste-%' then
      select p.data #> '{profile,analytics}' = 'true'::jsonb into measure
        from public.profiles p join public.entitlements e using (user_id)
       where p.user_id = p_user and e.pilot for share of p,e;
      if measure then
        insert into public.practice_quality(user_id,id,recommended)
          values(p_user,aid,coalesce((p_command->>'recommended')::boolean,false));
      end if;
    end if;
  end if;

  -- L'absence de rappel ou sa date donneraient un indice sur la note d'un
  -- examen en cours. Ne produire ces effets qu'à la clôture, même par export.
  if s is null or s->>'kind' <> 'oral' or (s->>'complete')::boolean then
    select p.days into days from public.practice_preferences p where user_id = p_user;
    if days is null or cardinality(days) = 0 then days := array[1,3,7,14]; end if;
    for step in select t.* from public.practice_attempts t
       where t.user_id = p_user and t.review and t.correct is not null
         and (case when s->>'kind' = 'oral' then t.session_id = sid else t.id = aid end)
       order by t.created_at,t.id
    loop
      select * into pending from public.practice_reminders
       where user_id = p_user and item_id = step.item_id;
      if found then
        update public.practice_quality set review_of = pending.error_id
         where user_id = p_user and id = step.id
           and exists (select 1 from public.practice_quality q
                        where q.user_id = p_user and q.id = pending.error_id);
      end if;
      if not step.correct then
        insert into public.practice_reminders (
          user_id,item_id,kind,objective_id,error_id,level,last_day,due
        ) values (p_user,step.item_id,step.kind,step.objective_id,step.id,0,today,today+days[1])
        on conflict (user_id,item_id) do update set
          error_id = excluded.error_id, level = 0, last_day = today, due = excluded.due,
          kind = excluded.kind, objective_id = excluded.objective_id;
      elsif not step.assisted and pending.due <= today then
        if pending.level + 1 >= cardinality(days) then
          delete from public.practice_reminders where user_id = p_user and item_id = step.item_id;
        else
          update public.practice_reminders set
            level = level + 1, last_day = today, due = today + days[level+2] - days[level+1]
          where user_id = p_user and item_id = step.item_id;
        end if;
      end if;
    end loop;
  end if;
  insert into public.practice_requests(user_id,id,digest,revision)
    values(p_user,req,fingerprint,new_revision);
  return jsonb_build_object('duplicate',false,'revision',new_revision);
end;
$$;

revoke all on function public.write_practice(uuid,jsonb,boolean),
  public.lock_practice_oral(uuid,uuid,integer,uuid),public.set_practice_days(uuid,integer[]),
  public.forget_practice(uuid) from public,anon,authenticated,service_role;
grant execute on function public.write_practice(uuid,jsonb,boolean),
  public.lock_practice_oral(uuid,uuid,integer,uuid),public.set_practice_days(uuid,integer[]),
  public.forget_practice(uuid) to service_role;
