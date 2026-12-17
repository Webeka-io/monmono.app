-- Leave PACO_TRIAL_START unset on all legacy servers before rolling back.
-- Restore only the original engine body, without deleting or moving usage.
do $rollback$
declare
  engine regprocedure := 'billing_private.quota_engine(uuid,jsonb,timestamptz)'::regprocedure;
  body text;
  expected text;
  signup_check text;
begin
  set local lock_timeout = '3s';
  select prosrc into strict body from pg_proc where oid=engine;
  case md5(body)
    when '4917e961c9c815ccc809e30a8a500dd7' then
      expected := '12f0156b0b6469d97cbda95483f7b5be';
      signup_check := $old$    if signup>=(args->>'trialStart')::timestamptz and signup<=stamp$old$;
    when 'decb7161ee08626d3309f6fa0bda1247' then
      expected := '204af0366d071075f4aa6badd455b952';
      signup_check := $old$    -- Mirror trialUntil. An unconfirmed or anonymous account has no signup here.
    if signup is not null then
      signup=greatest(signup,(args->>'trialStart')::timestamptz);
    end if;
    if signup<=stamp$old$;
    else raise exception 'monmono_drift_quota_engine';
  end case;

  body := replace(pg_get_functiondef(engine),'stamp timestamptz; paris date;',
    'stamp timestamptz; signup timestamptz; paris date;');
  execute replace(body,
    $free$  end if;
  if tier_name='premium' then day_end=least(day_end,rights.paid_until); end if;
  plan_name=tier_name;$free$,
    $old$  elsif rights.status is null and rights.paid_until is null and args->>'trialStart' is not null then
    select created_at into signup from auth.users where id=uid and email_confirmed_at<=stamp
      and email is not null and not coalesce(is_anonymous,false);
$old$ || signup_check || $old$ and stamp<signup+interval '168 hours' then
      tier_name='trial'; window_from=signup; window_to=signup+interval '168 hours';
    end if;
  end if;
  -- A monthly anniversary in the afternoon does not reset a Paris day.
  -- Recompute all rights earlier only if this grant is expiring.
  if tier_name='premium' then day_end=least(day_end,rights.paid_until);
  elsif tier_name='trial' then day_end=least(day_end,window_to); end if;
  plan_name=case when tier_name='trial' then 'premium' else tier_name end;$old$);
  if (select md5(prosrc) from pg_proc where oid=engine) is distinct from expected
    then raise exception 'monmono_freemium_rollback_failed'; end if;
end $rollback$;
