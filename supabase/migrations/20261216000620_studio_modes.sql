-- Un lot d'essai interrompu ne peut pas continuer sur un worker payant.
alter table studio.paco_library add column mode text check(mode in ('demo','production'));
update studio.paco_library set mode='demo' where active and exists(select from studio.paco_library_versions where test_only);
alter table studio.paco_library add constraint future_volume check(monthly_target<=15);

-- Lien de provenance immuable, aucune validation partagée.
create table studio.paco_library_forks (
 version_id uuid primary key references studio.paco_library_versions,
 episode_id uuid unique not null references studio.paco_episodes,
 created_by uuid not null, created_at timestamptz not null default now()
);
alter table studio.paco_library_forks enable row level security;
revoke all on studio.paco_library_forks from public,anon,authenticated,service_role;
grant select,insert on studio.paco_library_forks to paco_admin;
create policy internal_only on studio.paco_library_forks to paco_admin using(true) with check(true);
