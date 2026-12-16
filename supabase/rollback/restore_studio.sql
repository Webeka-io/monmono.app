-- Retour après le repli conservateur. La diffusion reste suspendue.
begin;
alter schema studio_hold_20261216000100 rename to studio;
grant usage on schema studio to paco_admin,paco_worker,paco_make;
commit;
