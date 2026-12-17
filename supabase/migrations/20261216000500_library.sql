-- La vidéothèque n'accorde aucun droit de publication sociale, et réciproquement.
create table studio.paco_library (
 id text primary key check(id='paco-app-30-v1'),
 active boolean not null default false,enabled boolean not null default false,
 monthly_target smallint not null default 0 check(monthly_target between 0 and 30),
 notice text, notified_at timestamptz,activated_at timestamptz
);
insert into studio.paco_library(id) values ('paco-app-30-v1');
create table studio.paco_library_items (
 id text primary key check(id ~ '^paco-app-(0[1-9]|[12][0-9]|30)$'),
 collection_id text not null references studio.paco_library,
 brief jsonb not null check(brief->>'id'=id),
 priority smallint not null, state text not null default 'queued' check(state in ('queued','writing','rendering','ready','blocked','approved','demo')),
 reason text not null default '', attempts int not null default 0 check(attempts between 0 and 3),
 instruction text not null default '', next_try timestamptz not null default now(),lease_token uuid,lease_until timestamptz,
 revision int not null default 1 check(revision>0), pending jsonb, model text,
 current_id uuid, published_id uuid, published_at timestamptz,
 updated_at timestamptz not null default now(), check((published_id is null)=(published_at is null))
);
create index library_queue on studio.paco_library_items(state,priority,next_try);
create table studio.paco_library_versions (
 id uuid primary key default gen_random_uuid(), episode_id text not null references studio.paco_library_items,
 revision integer not null check(revision>0),dossier jsonb not null check(dossier->>'id'=episode_id),
 media jsonb not null check(jsonb_typeof(media)='object' and media ? 'master'),
 model text not null, fingerprint text not null unique check(fingerprint ~ '^[0-9a-f]{64}$'),
 test_only boolean not null default true,created_at timestamptz not null default now(),
 unique(episode_id,id), unique(episode_id,revision),unique(id,fingerprint)
);
create unique index library_exports on studio.paco_library_versions((media#>>'{master,sha256}'));
create table studio.paco_library_previews(
 user_id uuid not null, version_id uuid not null references studio.paco_library_versions,
 opened_at timestamptz not null default clock_timestamp(), primary key(user_id,version_id)
);
create table studio.paco_library_reviews(
 id uuid primary key default gen_random_uuid(),user_id uuid not null,
 version_id uuid not null, fingerprint text not null,
 sources boolean not null check(sources),scene boolean not null check(scene),rights boolean not null check(rights),
 created_at timestamptz not null default now(), foreign key(version_id,fingerprint) references studio.paco_library_versions(id,fingerprint),
 unique(user_id,version_id), unique(id,user_id,version_id)
);
create table studio.paco_library_decisions (
 id uuid primary key default gen_random_uuid(),user_id uuid not null,version_id uuid not null references studio.paco_library_versions,
 decision text not null check(decision in ('approve','correct','reject','unpublish','restore')),
 instruction text not null default '',review_id uuid,created_at timestamptz not null default clock_timestamp(),
 check((decision='approve')=(review_id is not null)),
 foreign key(review_id,user_id,version_id) references studio.paco_library_reviews(id,user_id,version_id)
);
create unique index library_approval on studio.paco_library_decisions(version_id) where decision='approve';
alter table studio.paco_library_items
 add foreign key(id,current_id) references studio.paco_library_versions(episode_id,id),
 add foreign key(id,published_id) references studio.paco_library_versions(episode_id,id);
do $$
declare t text;
begin
 foreach t in array array['paco_library','paco_library_items','paco_library_versions','paco_library_previews','paco_library_reviews','paco_library_decisions'] loop
  execute format('alter table studio.%I enable row level security',t);
  execute format('revoke all on studio.%I from public,anon,authenticated,service_role',t);
  execute format('create policy internal_only on studio.%I to paco_worker,paco_admin using(true) with check(true)',t);
  execute format('grant select on studio.%I to paco_admin',t);
 end loop;
end $$;
grant insert on studio.paco_library_previews,studio.paco_library_items,studio.paco_library_reviews,studio.paco_library_decisions to paco_admin;
grant update,delete on studio.paco_library_previews to paco_admin;
grant update on studio.paco_library,studio.paco_library_items to paco_admin;
grant select on studio.paco_library,studio.paco_library_items,studio.paco_library_versions to paco_worker;
grant update(notice,notified_at) on studio.paco_library to paco_worker;
grant update(state,attempts,next_try,reason,lease_until,lease_token,pending,model,current_id,updated_at) on studio.paco_library_items to paco_worker;
grant insert on studio.paco_library_versions to paco_worker;
create function studio.guard_library() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user='paco_worker' and (new.state='approved' or old.state='approved') then raise exception 'admin_decision_required'; end if;
 if new.published_id is not null and new.published_id is distinct from old.published_id then
   if not exists(select from studio.paco_library_decisions d join studio.paco_library_versions v on d.version_id=v.id
    where v.id=new.published_id and not v.test_only and v.episode_id=new.id and d.decision='approve')
   then raise exception 'library_approval_required'; end if;
 end if;
 return new;
end $$;
revoke all on function studio.guard_library() from public,anon,authenticated,service_role;
create trigger guard_library before update on studio.paco_library_items for each row execute function studio.guard_library();
