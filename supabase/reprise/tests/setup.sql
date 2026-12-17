-- Seulement dans le cluster jetable du lanceur. Auth et les rôles sont simulés.
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(
  id uuid primary key default gen_random_uuid(),
  email text, created_at timestamptz not null default now(), email_confirmed_at timestamptz default now(),
  is_anonymous boolean default false, deleted_at timestamptz, raw_user_meta_data jsonb
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated;
-- Tester explicitement les privilèges implicites courants sur le schéma public.
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
