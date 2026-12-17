-- Remove the signup grant from both known engines (fresh install and reprise).
-- Retain each engine's own billing anchor, permissions and quota accounting.
-- No rewrite of historical trial operations, voice credits or entitlements.
do $migration$
declare
  engine regprocedure := 'billing_private.quota_engine(uuid,jsonb,timestamptz)'::regprocedure;
  body text;
  expected text;
begin
  set local lock_timeout = '3s';
  select prosrc into strict body from pg_proc where oid=engine;
  expected := case md5(body)
    when '12f0156b0b6469d97cbda95483f7b5be' then '4917e961c9c815ccc809e30a8a500dd7'
    when '204af0366d071075f4aa6badd455b952' then 'decb7161ee08626d3309f6fa0bda1247'
  end;
  if expected is null then raise exception 'monmono_drift_quota_engine'; end if;

  body := pg_get_functiondef(engine);
  body := left(body,strpos(body,'  elsif rights.status is null')-1) ||
    $free$  end if;
  if tier_name='premium' then day_end=least(day_end,rights.paid_until); end if;
  plan_name=tier_name;
$free$ || substr(body,strpos(body,$period$  if act='period'$period$));
  execute replace(body,' signup timestamptz;','');
  if (select md5(prosrc) from pg_proc where oid=engine) is distinct from expected
    then raise exception 'monmono_freemium_patch_failed'; end if;
end $migration$;
