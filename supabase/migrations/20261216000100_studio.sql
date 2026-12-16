-- Studio Paco. Schéma volontairement absent de la Data API.
create schema studio;
revoke all on schema studio from public, anon, authenticated, service_role;
do $$
declare r text;
begin
  foreach r in array array['paco_admin','paco_worker','paco_make'] loop
    if not exists(select from pg_roles where rolname=r) then
      execute format('create role %I nologin noinherit',r);
    end if;
    if exists(select from pg_roles where rolname=r and (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb)) then
      raise exception 'studio_role_conflict';
    end if;
    execute format('grant %I to postgres',r);
  end loop;
end $$;
grant usage on schema studio to paco_admin, paco_worker, paco_make;

create table studio.studio_members(
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check(role in ('admin','editor')),
  created_at timestamptz not null default now()
);
create table studio.paco_settings(
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false, paused boolean not null default true,
  updated_at timestamptz not null default now(), updated_by uuid
);
insert into studio.paco_settings default values;
create table studio.paco_limits(key text primary key,stamp timestamptz not null,hits integer not null check(hits>0));
create table studio.paco_episodes(
  id uuid primary key default gen_random_uuid(), rubric text not null check(rubric in ('defi','examen','chiffre')),
  created_by uuid not null,created_at timestamptz not null default now(), current_version_id uuid
);
create table studio.paco_versions(
  id uuid primary key default gen_random_uuid(), episode_id uuid not null references studio.paco_episodes,
  revision integer not null check(revision>0),content jsonb not null check(jsonb_typeof(content)='object'),
  fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
  created_by uuid not null,created_at timestamptz not null default now(),
  unique(episode_id,revision),unique(episode_id,id)
);
alter table studio.paco_episodes add foreign key(id,current_version_id) references studio.paco_versions(episode_id,id);
create index versions_hash on studio.paco_versions(fingerprint);
create table studio.paco_sources(
 id uuid primary key default gen_random_uuid(), version_id uuid not null references studio.paco_versions,
 source jsonb not null,checked_by uuid
);
create index sources_version on studio.paco_sources(version_id);
create table studio.paco_assets(
 id uuid primary key default gen_random_uuid(), version_id uuid not null references studio.paco_versions,
 kind text not null check(kind in ('original','export')),
 path text not null unique check(path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.mp4$'),
 sha256 text check(sha256 ~ '^[a-f0-9]{64}$'), duration_ms integer, technical jsonb not null default '{}',
 verified boolean not null default false, test_only boolean not null default true,
 created_at timestamptz not null default now(),srt text,vtt text,poster_path text,
 check(kind<>'export' or (sha256 is not null and duration_ms is not null and duration_ms between 3000 and 90000))
);
create unique index exports_hash on studio.paco_assets(sha256) where kind='export';
create index assets_version on studio.paco_assets(version_id);
create table studio.paco_render_jobs(
 id uuid primary key default gen_random_uuid(), version_id uuid not null references studio.paco_versions,
 kind text not null check(kind in ('import','render')), original_id uuid references studio.paco_assets,
 dedup_key text not null unique, state text not null default 'queued' check(state in ('queued','running','failed','cancelled','done')),
 progress integer not null default 0 check(progress between 0 and 100), attempts integer not null default 0 check(attempts between 0 and 5),
 lease_until timestamptz, lease_token uuid,cost numeric not null default 0 check(cost>=0),
 output_id uuid references studio.paco_assets,error text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check((kind='import')=(original_id is not null)), check(state<>'done' or output_id is not null)
);
create index render_queue on studio.paco_render_jobs(state,lease_until,created_at);
create index render_output on studio.paco_render_jobs(output_id);
create table studio.paco_previews(
 version_id uuid not null references studio.paco_versions,asset_id uuid not null references studio.paco_assets,
 user_id uuid not null,opened_at timestamptz not null default now(),primary key(version_id,asset_id,user_id)
);
create table studio.paco_reviews(
 id uuid primary key default gen_random_uuid(),version_id uuid not null references studio.paco_versions,
 asset_id uuid not null references studio.paco_assets,user_id uuid not null,sha256 text not null,
 created_at timestamptz not null default now(),unique(id,version_id,asset_id,user_id,sha256)
);
create table studio.paco_approvals(
 id uuid primary key default gen_random_uuid(),version_id uuid not null references studio.paco_versions,
 asset_id uuid not null references studio.paco_assets,user_id uuid not null,sha256 text not null,
 fingerprint text not null,accounts jsonb not null,review_id uuid not null unique,
 created_at timestamptz not null default now(),revoked_at timestamptz,
 unique(id,version_id),foreign key(review_id,version_id,asset_id,user_id,sha256)
 references studio.paco_reviews(id,version_id,asset_id,user_id,sha256)
);
create unique index one_approval on studio.paco_approvals(version_id) where revoked_at is null;
create unique index one_approved_export on studio.paco_approvals(sha256) where revoked_at is null;
create table studio.paco_slots(
 id uuid primary key default gen_random_uuid(), day date not null unique,version_id uuid not null unique references studio.paco_versions,
 approval_id uuid not null,scheduled_at timestamptz not null, frozen_at timestamptz,paused boolean not null default false,
 created_at timestamptz not null default now(),foreign key(approval_id,version_id) references studio.paco_approvals(id,version_id),
 check(scheduled_at=(day+time '18:00') at time zone 'Europe/Paris')
);
create table studio.paco_deliveries(
 id uuid primary key default gen_random_uuid(),slot_id uuid not null references studio.paco_slots on delete cascade,
 platform text not null check(platform in ('instagram','facebook','youtube','tiktok')),
 account_id text not null, state text not null default 'pending'
 check(state in ('pending','claimed','submitted','published','unknown','failed_before_send','cancelled')),
 external_id text,link text,error text,rearmed_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(slot_id,platform),unique(account_id,platform,external_id),
 check(state not in ('submitted','published') or nullif(external_id,'') is not null)
);
create table studio.paco_runs(
 run_id text primary key,day date not null,created_at timestamptz not null default now(),action text not null,reason text
);
create index runs_day on studio.paco_runs(day);
create table studio.paco_checks(
 id uuid primary key default gen_random_uuid(),run_id text not null,day date not null,created_at timestamptz not null default now(),checks jsonb not null
);
create table studio.tiktok_account(
 singleton boolean primary key default true check(singleton),enabled boolean not null default false,profile_id text,account_id text,
 username text,linked_at timestamptz,linked_by uuid
);
insert into studio.tiktok_account default values;
create table studio.tiktok_oauth(hash text primary key,user_id uuid not null, expires_at timestamptz not null);
create table studio.tiktok_consents(
 id uuid primary key default gen_random_uuid(), version_id uuid not null references studio.paco_versions,
 day date not null,account_id text not null, username text not null,sha256 text not null,settings jsonb not null,
 user_id uuid not null,created_at timestamptz not null default now(), revoked_at timestamptz,proof text not null
);
create unique index one_consent on studio.tiktok_consents(version_id) where revoked_at is null;
create table studio.paco_attempts(
 id uuid primary key default gen_random_uuid(), delivery_id uuid not null references studio.paco_deliveries,
 run_id text not null references studio.paco_runs,token_hash text not null unique,expires_at timestamptz not null,
 created_at timestamptz not null default now(),received_at timestamptz,outcome text,external_id text,
 consent_id uuid references studio.tiktok_consents,receipt_hash text,unique(delivery_id,run_id)
);
create index pending_receipts on studio.paco_attempts(expires_at) where received_at is null;
create table studio.tiktok_jobs(
 attempt_id uuid primary key references studio.paco_attempts,consent_id uuid not null references studio.tiktok_consents,
 state text not null check(state in ('queued','sending','submitted','published','unknown','rejected')),
 zernio_id text,checked_at timestamptz not null default now(),created_at timestamptz not null default now()
);
create table studio.paco_events(
 id uuid primary key default gen_random_uuid(),kind text not null,detail text not null default '' check(length(detail)<=500),
 actor_id uuid,delivery_id uuid references studio.paco_deliveries,job_id uuid references studio.paco_render_jobs,
 created_at timestamptz not null default now()
);
create index events_kind on studio.paco_events(kind,created_at desc);
create table studio.paco_metrics(
 id uuid primary key default gen_random_uuid(),delivery_id uuid not null references studio.paco_deliveries,collected_at timestamptz not null,
 source text not null,metrics jsonb not null,unique(delivery_id,collected_at,source)
);

-- Les rôles techniques reçoivent uniquement les verbes nécessaires. Aucun
-- droit d'écriture sur l'historique des versions, des relectures ou le journal.
revoke all on all tables in schema studio from public, anon, authenticated, service_role;
grant select on all tables in schema studio to paco_admin;
grant select on studio.studio_members,studio.paco_settings,studio.paco_limits,studio.paco_episodes,
 studio.paco_versions,studio.paco_assets,studio.paco_render_jobs,studio.paco_reviews,studio.paco_approvals,
 studio.paco_slots,studio.paco_deliveries,studio.paco_attempts,studio.paco_runs,studio.paco_events,
 studio.tiktok_account,studio.tiktok_consents,studio.tiktok_jobs to paco_worker,paco_make;
grant insert on studio.paco_events to paco_admin,paco_worker,paco_make;
grant insert,update on studio.paco_limits to paco_admin,paco_worker,paco_make;
grant insert,update,delete on studio.studio_members,studio.tiktok_oauth,studio.paco_slots,studio.paco_previews to paco_admin;
grant insert on studio.paco_episodes,studio.paco_versions,studio.paco_reviews,studio.paco_sources,
 studio.paco_render_jobs,studio.paco_approvals,studio.paco_metrics,studio.tiktok_consents to paco_admin;
grant update(current_version_id) on studio.paco_episodes to paco_admin;
grant update(revoked_at) on studio.paco_approvals,studio.tiktok_consents to paco_admin;
grant update on studio.paco_settings,studio.tiktok_account to paco_admin;
grant update(state,updated_at,lease_token,lease_until,error) on studio.paco_render_jobs to paco_admin;
grant update on studio.paco_render_jobs,studio.tiktok_jobs to paco_worker;
grant insert on studio.paco_assets to paco_worker,paco_admin;
grant update(sha256,test_only) on studio.paco_assets to paco_worker;
grant select,insert on studio.paco_checks to paco_make;
grant insert,update on studio.paco_runs to paco_make;
grant insert on studio.paco_attempts,studio.tiktok_jobs to paco_make;
grant update(received_at,outcome,external_id,receipt_hash) on studio.paco_attempts to paco_make,paco_worker;
grant insert on studio.paco_deliveries to paco_admin,paco_make;
grant update(state,external_id,link,error,rearmed_at,updated_at) on studio.paco_deliveries to paco_admin,paco_worker,paco_make;
grant update(frozen_at) on studio.paco_slots to paco_make;
-- FOR SHARE utilise le privilège UPDATE sur au moins une colonne.
grant update(singleton) on studio.paco_settings,studio.tiktok_account to paco_make,paco_worker;
grant update(id) on studio.paco_episodes,studio.paco_approvals,studio.tiktok_consents to paco_make,paco_worker;
do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='studio' loop
   execute format('alter table studio.%I enable row level security',t);
   execute format('create policy internal_only on studio.%I to paco_admin,paco_make,paco_worker using (true) with check (true)',t);
 end loop;
end $$;

create function studio.guard_studio() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_table_name='paco_slots' then
   if old.frozen_at is not null then
     if tg_op='DELETE' then raise exception 'slot_frozen'; end if;
     if (new.day,new.scheduled_at,new.version_id,new.approval_id,new.frozen_at)
        is distinct from (old.day,old.scheduled_at,old.version_id,old.approval_id,old.frozen_at)
     then raise exception 'slot_frozen'; end if;
   end if;
   if tg_op='DELETE' then return old; end if;
 elsif tg_table_name='paco_deliveries' then
   if new.state<>old.state and not (
     (old.state='pending' and new.state in ('claimed','cancelled','failed_before_send')) or
     (old.state='claimed' and new.state in ('submitted','published','unknown','failed_before_send')) or
     (old.state='submitted' and new.state in ('published','unknown','failed_before_send')) or
     (old.state='unknown' and new.state in ('published','failed_before_send')) or
     (old.state='failed_before_send' and new.state='pending' and new.rearmed_at is not null and current_user='paco_admin')
   ) then raise exception 'invalid_delivery_transition'; end if;
   if old.state='published' and new is distinct from old then raise exception 'publication_locked'; end if;
 elsif tg_table_name='paco_attempts' then
   if old.received_at is not null and new is distinct from old then raise exception 'receipt_locked'; end if;
 elsif tg_table_name='paco_assets' and old.kind='export' then raise exception 'export_locked';
 end if;
 return new;
end $$;
revoke all on function studio.guard_studio() from public, anon, authenticated, service_role;
create trigger freeze_slot before update or delete on studio.paco_slots for each row execute function studio.guard_studio();
create trigger transition before update on studio.paco_deliveries for each row execute function studio.guard_studio();
create trigger receipt before update on studio.paco_attempts for each row execute function studio.guard_studio();
create trigger immutable_export before update on studio.paco_assets for each row execute function studio.guard_studio();

-- Storage Supabase est facultatif uniquement sur la pile de développement.
do $$
begin
 if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
   insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
   values ('paco-imports','paco-imports',false,95000000,array['video/mp4']),
          ('paco-exports','paco-exports',false,95000000,array['video/mp4','image/jpeg']);
   execute $policy$create policy paco_private on storage.objects as restrictive for all to anon,authenticated
      using(bucket_id not in ('paco-exports','paco-imports')) with check(bucket_id not in ('paco-exports','paco-imports'))$policy$;
 end if;
end $$;
