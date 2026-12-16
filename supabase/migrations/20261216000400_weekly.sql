-- Les propositions restent privées. Seul un administrateur crée un créneau.
alter table studio.paco_settings
  add column preparation boolean not null default false,
  add column notifications boolean not null default false,
  add column prepare_at text not null default '09:00' check(prepare_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column remind_at text not null default '10:00' check(remind_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

create table studio.paco_weeks (
 monday date primary key check(extract(isodow from monday)=1),
 created_at timestamptz not null default now()
);
create table studio.paco_proposals (
 id uuid primary key default gen_random_uuid(),
 monday date not null references studio.paco_weeks,
 day date unique not null check(day between monday and monday+6),
 rubric text not null check(rubric in ('defi','examen','chiffre')),
 state text not null default 'queued' check(state in ('queued','writing','rendering','ready','blocked','scheduled','occupied')),
 episode_id uuid unique references studio.paco_episodes,
 version_id uuid references studio.paco_versions,
 job_id uuid references studio.paco_render_jobs,
 asset_id uuid references studio.paco_assets,
 instruction text not null default '' check(length(instruction)<=4000),
 attempts int not null default 0 check(attempts between 0 and 5),
 next_try timestamptz not null default now(),
 reason text not null default '',model text not null default '',
 lease_token uuid,lease_until timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(episode_id,version_id) references studio.paco_versions(episode_id,id),
 check((version_id is null)=(episode_id is null)),
 check(state not in ('ready','scheduled') or (asset_id is not null and job_id is not null and version_id is not null))
);
create index proposals_queue on studio.paco_proposals(state,next_try,day);
create table studio.paco_decisions (
 id uuid primary key default gen_random_uuid(),
 proposal_id uuid not null references studio.paco_proposals,
 version_id uuid not null references studio.paco_versions,
 asset_id uuid not null references studio.paco_assets,
 user_id uuid not null, day date,
 decision text not null check(decision in ('approve','correct','reject')),
 instruction text not null default '', attestations jsonb not null default '{}', created_at timestamptz not null default now()
);
create index decisions_version on studio.paco_decisions(version_id);
create table studio.paco_attestations (
 review_id uuid primary key references studio.paco_reviews,
 job_id uuid not null references studio.paco_render_jobs,
 fingerprint text not null,
 sources boolean not null check(sources),rights boolean not null check(rights),youtube boolean not null check(youtube),
 created_at timestamptz not null default now()
);
create table studio.paco_heartbeats (
 component text primary key, checked_at timestamptz not null, success_at timestamptz,
 ok boolean,detail text not null, remedy text not null
);
create table studio.paco_reminders (
 id uuid primary key default gen_random_uuid(),
 monday date not null unique references studio.paco_weeks,admin_id uuid,
 ready int not null check(ready between 0 and 7),blocked int not null check(blocked between 0 and 7),
 message text not null,email_state text not null,created_at timestamptz not null default now()
);
-- Le montant est exprimé en appels pour le texte et la recherche, en euros pour la voix.
create table studio.paco_costs (
 provider text not null check(provider in ('astra','search','voice')),
 request_key text not null, created_at timestamptz not null default now(),
 reserved numeric not null check(reserved>0),actual numeric check(actual>=0),
 details jsonb, settled_at timestamptz, primary key(provider,request_key)
);
create index costs_period on studio.paco_costs(provider,created_at);
insert into studio.paco_costs(provider,request_key,created_at,reserved,settled_at)
 select 'voice',id::text,created_at,detail::numeric,created_at from studio.paco_events
 where kind='voice_cost' and detail ~ '^[0-9]+([.][0-9]+)?$' and detail::numeric>0;

do $$
declare t text;
begin
 foreach t in array array['paco_weeks','paco_proposals','paco_decisions','paco_attestations','paco_heartbeats','paco_reminders','paco_costs'] loop
   execute format('alter table studio.%I enable row level security',t);
   execute format('revoke all on studio.%I from public, anon, authenticated, service_role',t);
   execute format('create policy internal_only on studio.%I to paco_admin,paco_worker,paco_make using(true) with check(true)',t);
   execute format('grant select on studio.%I to paco_admin',t);
 end loop;
end $$;
grant select on studio.paco_proposals,studio.paco_decisions,studio.paco_attestations to paco_make;
grant insert on studio.paco_decisions, studio.paco_attestations to paco_admin;
grant update on studio.paco_proposals to paco_admin;
grant select on studio.paco_decisions,studio.paco_metrics to paco_worker;
grant select,insert on studio.paco_weeks,studio.paco_costs,studio.paco_reminders,studio.paco_heartbeats,studio.paco_proposals to paco_worker;
grant update(actual,details,settled_at) on studio.paco_costs to paco_worker;
grant update(email_state) on studio.paco_reminders to paco_worker;
grant update on studio.paco_heartbeats to paco_worker;
grant update(state,episode_id,version_id,job_id,asset_id,attempts,next_try,reason,model,lease_token,lease_until,updated_at)
 on studio.paco_proposals to paco_worker;
-- Un auteur NULL désigne le service, sans identité d'élève ou de signataire inventée.
alter table studio.paco_episodes alter column created_by drop not null;
alter table studio.paco_versions alter column created_by drop not null;
grant insert(rubric) on studio.paco_episodes to paco_worker;
grant insert(episode_id,revision,content,fingerprint) on studio.paco_versions to paco_worker;
grant insert(version_id,source) on studio.paco_sources to paco_worker;
grant insert(version_id,kind,dedup_key) on studio.paco_render_jobs to paco_worker;
grant update(current_version_id) on studio.paco_episodes to paco_worker;

create function studio.guard_preparation() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if current_user <> 'paco_worker' then return new; end if;
 if tg_table_name='paco_proposals' then
   if new.state='scheduled' or (tg_op='UPDATE' and old.state='scheduled') then
     raise exception 'admin_decision_required';
   end if;
 elsif tg_table_name='paco_versions' then
   if new.created_by is not null or new.content->>'rights' is distinct from 'pending'
      or exists(select from jsonb_array_elements(new.content->'sources') s where s->>'status' is distinct from 'pending' or coalesce(s->>'reviewer','')<>'')
   then raise exception 'human_attestation_required'; end if;
 elsif tg_table_name='paco_episodes' then
   if not exists(select from studio.paco_versions v where v.episode_id=old.id and v.id=new.current_version_id and v.created_by is null)
      or (old.current_version_id is not null and not exists(
         select from studio.paco_proposals p where p.state='writing' and p.episode_id=old.id and p.version_id=old.current_version_id))
      or exists(select from studio.paco_approvals a where a.version_id=old.current_version_id)
      or exists(select from studio.paco_slots s where s.version_id=old.current_version_id)
   then raise exception 'protected_episode'; end if;
 end if;
 return new;
end $$;
revoke all on function studio.guard_preparation() from public,anon,authenticated,service_role;
create trigger service_proposal before insert or update on studio.paco_proposals for each row execute function studio.guard_preparation();
create trigger service_version before insert on studio.paco_versions for each row execute function studio.guard_preparation();
create trigger service_episode before update of current_version_id on studio.paco_episodes for each row execute function studio.guard_preparation();
