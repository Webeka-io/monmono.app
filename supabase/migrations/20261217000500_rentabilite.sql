-- Private management journal. Never expose a financial table through the Data API.
create schema profit_private;
revoke all on schema profit_private from public, anon, authenticated, service_role;
grant usage on schema profit_private to paco_admin;

create table profit_private.journal (
  id bigint generated always as identity primary key,
  scope text not null check (scope in ('test','live')),
  kind text not null check (kind in ('expense','rate')),
  reference text not null check (char_length(reference) between 1 and 150),
  effective date not null,
  details jsonb not null check (jsonb_typeof(details)='object' and octet_length(details::text)<=2048),
  recorded timestamptz not null default now(),
  actor uuid references auth.users(id) on delete set null,
  unique(scope,kind,reference)
);
create index journal_coverage on profit_private.journal(scope,effective,kind);
create index journal_actor on profit_private.journal(actor);
create table profit_private.scenarios (
  scope text not null check (scope in ('test','live')),
  actor uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  details jsonb not null check (jsonb_typeof(details)='object' and octet_length(details::text)<=16384),
  recorded timestamptz not null default now(),
  primary key (actor,scope,title)
);
alter table profit_private.journal enable row level security;
alter table profit_private.scenarios enable row level security;
revoke all on all tables in schema profit_private from public, anon, authenticated, service_role, paco_admin, paco_make, paco_worker;

-- One append-only batch, including imports. A conflicting duplicate raises and
-- rolls back the entire statement. An identical retry is a no-op.
create function profit_private.write_records(member uuid, environment text, records jsonb)
returns int language plpgsql security definer set search_path='' as $$
declare
  item jsonb; inserted int := 0;
begin
  if not exists(select from studio.studio_members where user_id=member and role='admin') then
    raise insufficient_privilege;
  end if;
  if environment not in ('test','live') or jsonb_typeof(records)<>'array'
    or jsonb_array_length(records) not between 1 and 200 then
    raise invalid_parameter_value;
  end if;
  for item in select value from jsonb_array_elements(records) order by value->>'reference' loop
    if item->>'kind'='scenario' then
      insert into profit_private.scenarios(scope,actor,title,details)
        values(environment,member,item->>'reference',item->'details')
        on conflict (actor,scope,title) do update set details=excluded.details, recorded=clock_timestamp();
    else
      insert into profit_private.journal(scope,actor,kind,reference,effective,details)
        values(environment,member,item->>'kind',item->>'reference',(item->'details'->>'day')::date,item->'details')
        on conflict do nothing;
      if not found then
        if not exists (select from profit_private.journal where scope=environment
          and kind=item->>'kind' and reference=item->>'reference' and details=item->'details') then
          raise unique_violation;
        end if;
        continue;
      end if;
    end if;
    inserted:=inserted+1;
  end loop;
  return inserted;
end $$;

create function profit_private.read_records(member uuid, environment text)
returns table(kind text,title text,details jsonb,recorded timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select from studio.studio_members where user_id=member and role='admin') then
    raise insufficient_privilege;
  end if;
  return query select j.kind,j.reference,j.details,j.recorded from profit_private.journal j
    where j.scope=environment
    union all select 'scenario',s.title,s.details,s.recorded from profit_private.scenarios s
    where s.scope=environment and s.actor=member;
end $$;

-- Daily account facts are consumed only in the server-side report. No name,
-- address, content, transcript, invoice identifier or raw Auth ID is returned.
create function profit_private.participation(member uuid, since_at timestamptz, until_at timestamptz)
returns table (kind text, account text, at_time timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select from studio.studio_members where user_id=member and role='admin') then
    raise insufficient_privilege;
  end if;
  return query
    with activity as (
      select user_id,created_at from public.exercise_attempts where created_at>=since_at and created_at<until_at
      union all select user_id,created_at from public.practice_attempts p
        where p.kind<>'settings' and created_at>=since_at and created_at<until_at
      union all select user_id,created_at from public.product_events
        where event in ('debrief','preparation') and created_at>=since_at and created_at<until_at
      union all select user_id,created_at from public.quotas
        where success is true and created_at>=since_at and created_at<until_at
    )
    select 'activity',encode(sha256(convert_to('monmono:finance:v1:'||a.user_id::text,'UTF8')),'hex'),min(a.created_at)
    from activity a group by a.user_id,(a.created_at at time zone 'Europe/Paris')::date
    union all
    select 'registration',encode(sha256(convert_to('monmono:finance:v1:'||u.id::text,'UTF8')),'hex'),u.created_at
    from auth.users u where u.created_at>=since_at and u.created_at<until_at and u.email_confirmed_at is not null
      and u.deleted_at is null and not u.is_anonymous;
end $$;

revoke all on all functions in schema profit_private from public, anon, authenticated, service_role, paco_make, paco_worker;
grant execute on function profit_private.read_records(uuid,text),
  profit_private.write_records(uuid,text,jsonb),profit_private.participation(uuid,timestamptz,timestamptz) to paco_admin;
