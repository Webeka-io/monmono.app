-- Schéma seul, hors écriture. Conserver cette protection lors d’un simple
-- retour à une application antérieure, qui peut encore rejouer un ancien tour.
begin;
set local lock_timeout='5s';
alter table public.conversations disable trigger paco_remember_ids;
alter table public.messages disable trigger paco_prevent_replay;
commit;
