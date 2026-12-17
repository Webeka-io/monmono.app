-- Tests en situation réelle de rôle sur deux élèves factices.
insert into billing_private.stripe_accounts values
 ('00000000-0000-4000-8000-000000000001','test','acct_export');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $rls$
begin
  if (select count(user_id) from public.entitlements) <> 1
    or not exists(select from public.entitlements where user_id=auth.uid()) then
    raise exception 'RLS incorrecte';
  end if;
  perform pilot,customer_id,subscription_id,status,current_period_end,cancel_at,cancel_at_period_end,
    stripe_mode,paid_from,paid_until,invoice_id,billing_anchor,offer_code
    from public.entitlements where user_id=auth.uid();
  -- Requête de l'export actuel, même après liaison à un marchand fictif.
  perform * from public.entitlements where user_id=auth.uid() order by user_id limit 500;
  if not found or exists(select from public.entitlements e where to_jsonb(e) ? 'stripe_account') then
    raise exception 'Export indisponible ou compte marchand visible';
  end if;
  begin
    perform stripe_account from billing_private.stripe_accounts;
    raise exception 'Identifiant marchand accessible';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.entitlements set offer_code='premium_6m' where user_id=auth.uid();
    raise exception 'Modification de formule par un élève';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.invoice_book('report','{}'::jsonb);
    raise exception 'Accès élève aux factures';
  exception when insufficient_privilege then null;
  end;
end $rls$;
set local role anon;
do $anon$
begin
  begin
    perform user_id from public.entitlements;
    raise exception 'Accès anonyme aux droits';
  exception when insufficient_privilege then null;
  end;
end $anon$;
set local role service_role;
do $service$
begin
  perform offer_code from public.entitlements;
  begin
    perform * from billing_private.sales;
    raise exception 'Accès direct au registre';
  exception when insufficient_privilege then null;
  end;
end $service$;
reset role;
