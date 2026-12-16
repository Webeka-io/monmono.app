-- Repli conservateur. Exécuter après suspension, rapprochement des reçus et
-- arrêt des processus. Les preuves et les buckets privés restent intacts.
begin;
set local lock_timeout='5s';
lock table studio.paco_settings, studio.paco_deliveries, studio.tiktok_jobs, studio.paco_render_jobs in access exclusive mode;
do $$
begin
 if exists(select from studio.paco_deliveries where state='claimed')
    or exists(select from studio.tiktok_jobs where state in ('queued','sending'))
    or exists(select from studio.paco_render_jobs where state='running')
 then raise exception 'studio_operation_in_progress'; end if;
end $$;
update studio.paco_settings set paused=true,enabled=false,updated_at=now();
update studio.tiktok_account set enabled=false;
update studio.tiktok_consents set revoked_at=now() where revoked_at is null;
delete from studio.tiktok_oauth;
revoke usage on schema studio from paco_admin, paco_worker, paco_make;
alter schema studio rename to studio_hold_20261216000100;
commit;
