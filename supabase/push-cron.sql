-- Opt-in operator action, outside migrations. Review Vault and pg_net grants
-- before scheduling. Name the two secrets monmono_push_url (exact HTTPS
-- endpoint including /api/push/dispatch) and monmono_push_secret (raw token).
-- A named job is updated in place on replay under the same owner.
do $setup$
begin
 if exists(select from cron.job where jobname='monmono-push' and username<>current_user) then
   raise exception 'concurrent_scheduler';
 end if;
 if not exists(select from vault.decrypted_secrets where name='monmono_push_url'
     and decrypted_secret ~ '^https://(www\.monmono\.app|monmono(app)?-[a-z0-9-]+-webeka\.vercel\.app)/api/push/dispatch$')
    or not exists(select from vault.decrypted_secrets where name='monmono_push_secret'
     and decrypted_secret ~ '^[A-Za-z0-9_-]{43,128}$')
 then raise exception 'push_configuration'; end if;
 if exists(select from pg_roles where rolname in ('anon','authenticated','service_role','paco_worker','paco_admin','paco_make')
     and (has_table_privilege(oid,'net.http_request_queue','select') or has_table_privilege(oid,'vault.decrypted_secrets','select')))
 then raise exception 'restrict_queue_and_vault_first'; end if;
 perform cron.schedule('monmono-push','*/15 * * * *',$job$
   select net.http_post(
      url:=u.decrypted_secret,
      headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||k.decrypted_secret),
      body:='{}'::jsonb,timeout_milliseconds:=60000)
   from vault.decrypted_secrets u cross join vault.decrypted_secrets k
   where u.name='monmono_push_url' and k.name='monmono_push_secret'
     and u.decrypted_secret ~ '^https://(www\.monmono\.app|monmono(app)?-[a-z0-9-]+-webeka\.vercel\.app)/api/push/dispatch$'
 $job$);
end
$setup$;
