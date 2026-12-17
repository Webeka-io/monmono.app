-- Private management journal. Never expose a financial table through the Data API.
create schema profit_private;
revoke all on schema profit_private from public, anon, authenticated, service_role;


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
alter table profit_private.journal enable row level security;
revoke all on all tables in schema profit_private from public, anon, authenticated, service_role, paco_admin, paco_make, paco_worker;
