-- Le profil, les rendez-vous, les brouillons et les bilans forment un seul
-- agrégat versionné. Une confirmation remplace cet agrégat en une écriture.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision > 0),
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 2097152)
);

create function public.check_profile_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;
  return new;
end;
$$;
create trigger profile_revision before update on public.profiles
  for each row execute function public.check_profile_revision();

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id,id)
);

create table public.messages (
  user_id uuid not null,
  conversation_id uuid not null,
  id uuid not null,
  role text not null check (role in ('user','assistant')),
  status text not null check (status in ('pending','complete','interrupted')),
  content text not null check (char_length(content) <= 16384),
  revision integer not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id,id,role),
  foreign key (user_id,conversation_id) references public.conversations(user_id,id) on delete cascade
);
create index messages_recent on public.messages (user_id, created_at desc);

create table public.exercise_attempts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text not null check (char_length(exercise_id) between 1 and 96),
  version int not null check (version > 0),
  choice int not null check (choice >= 0),
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index attempts_recent on public.exercise_attempts (user_id, created_at desc);
create index attempts_first on public.exercise_attempts (user_id, exercise_id, version, created_at);

create table public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pilot boolean not null default false,
  pilot_since timestamptz,
  customer_id text unique,
  subscription_id text unique,
  status text,
  current_period_end timestamptz,
  sync_revision integer not null default 0 check (sync_revision >= 0)
);

create function public.set_pilot_since() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.pilot and (tg_op = 'INSERT' or not old.pilot) then
    new.pilot_since := now();
  elsif not new.pilot then
    new.pilot_since := null;
  end if;
  return new;
end;
$$;
create trigger pilot_since before insert or update of pilot on public.entitlements
  for each row execute function public.set_pilot_since();

create table public.stripe_events (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  created_at timestamptz not null default now()
);
create index stripe_events_recent on public.stripe_events (user_id, created_at desc);

create table public.product_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('onboarding','debrief','recommended','preparation')),
  ref uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id,event,ref)
);
create index product_events_recent on public.product_events (user_id,created_at desc);

create table public.quotas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (feature in ('chat','analysis','audio','exercise')),
  created_at timestamptz not null default now(),
  success boolean,
  duration_ms int not null default 0 check (duration_ms >= 0),
  units int not null default 0 check (units >= 0)
);
create index quotas_recent on public.quotas (user_id,feature,created_at desc);

-- Le verrou transactionnel sérialise les réservations entre instances Vercel.
-- Un échec technique libère le crédit quotidien, mais compte pour l'anti-rafale.
create function public.reserve_quota(p_user_id uuid, p_feature text, p_limit int, p_rate int)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  day_start timestamptz := date_trunc('day',now(),'Europe/Paris');
  minute_start timestamptz := now() - interval '1 minute';
  daily_count bigint;
  minute_count bigint;
  reservation uuid;
begin
  if coalesce(p_limit,0) <= 0 or coalesce(p_rate,0) <= 0 then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_feature, 0));
  select count(*) filter (
           where created_at >= day_start
             and (success or (success is null and created_at > now() - interval '10 minutes'))
         ),
         count(*) filter (where created_at >= minute_start)
    into daily_count, minute_count
    from public.quotas
   where user_id = p_user_id and feature = p_feature
     and created_at >= least(day_start,minute_start);
  if daily_count >= p_limit or minute_count >= p_rate then return null; end if;
  insert into public.quotas (user_id,feature) values (p_user_id,p_feature)
    returning id into reservation;
  return reservation;
end;
$$;

create function public.finish_quota(
  p_id uuid, p_success bool, p_duration_ms int default 0, p_units int default 0
)
returns void language sql security invoker set search_path = '' as $$
  update public.quotas
     set success = p_success, duration_ms = p_duration_ms, units = p_units
   where id = p_id and success is null;
$$;

-- Retirer aussi les privilèges implicites présents sur certains projets Supabase.
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.exercise_attempts enable row level security;
alter table public.entitlements enable row level security;
alter table public.stripe_events enable row level security;
alter table public.product_events enable row level security;
alter table public.quotas enable row level security;

revoke all on public.profiles, public.conversations, public.messages,
  public.exercise_attempts, public.entitlements, public.stripe_events,
  public.product_events, public.quotas from public, anon, authenticated, service_role;
grant select,insert,update,delete on public.profiles, public.conversations, public.messages,
  public.exercise_attempts, public.entitlements, public.stripe_events,
  public.product_events, public.quotas to service_role;
revoke all on function public.check_profile_revision(), public.set_pilot_since(),
  public.reserve_quota(uuid,text,int,int), public.finish_quota(uuid,bool,int,int)
  from public, anon, authenticated, service_role;
grant execute on function public.reserve_quota(uuid,text,int,int),
  public.finish_quota(uuid,bool,int,int) to service_role;

grant select on public.profiles, public.conversations, public.messages,
  public.exercise_attempts, public.entitlements, public.product_events, public.quotas,
  public.stripe_events to authenticated;
grant insert,update on public.profiles to authenticated;

create policy profile_read on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy profile_insert on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 1);
create policy profile_update on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy conversations_read on public.conversations for select to authenticated
  using ((select auth.uid()) = user_id);
create policy messages_read on public.messages for select to authenticated
  using ((select auth.uid()) = user_id);
create policy attempts_read on public.exercise_attempts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy entitlements_read on public.entitlements for select to authenticated
  using ((select auth.uid()) = user_id);
create policy product_events_read on public.product_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy quotas_read on public.quotas for select to authenticated
  using ((select auth.uid()) = user_id);
create policy stripe_events_read on public.stripe_events for select to authenticated
  using ((select auth.uid()) = user_id);
