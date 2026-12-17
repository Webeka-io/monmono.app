-- Avant toute reprise des envois. Les empreintes restent privées sous RLS.
begin;
set local lock_timeout='5s';
alter table public.conversations enable trigger paco_remember_ids;
alter table public.messages enable trigger paco_prevent_replay;
commit;
