-- Le fournisseur est relu côté serveur avant l'appel. Chaque synchronisation
-- réunit la vérification de révision, le reçu technique et les droits en base.
create function public.sync_billing(
  p_id text,
  p_type text,
  p_customer text,
  p_revision integer,
  p_subscription text default null,
  p_status text default null,
  p_end timestamptz default null
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid;
  current_revision integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('stripe:' || p_id, 0));
  if exists (select 1 from public.stripe_events where id = p_id) then
    return 'duplicate';
  end if;
  select user_id, sync_revision into owner_id, current_revision
    from public.entitlements where customer_id = p_customer for update;
  if not found then return 'unknown'; end if;
  if current_revision is distinct from p_revision then return 'conflict'; end if;

  insert into public.stripe_events (id, user_id, event_type)
    values (p_id, owner_id, p_type);
  update public.entitlements
     set subscription_id = p_subscription,
         status = p_status,
         current_period_end = p_end,
         sync_revision = current_revision + 1
   where user_id = owner_id;
  return 'saved';
end;
$$;

revoke all on function public.sync_billing(text,text,text,int,text,text,timestamptz)
  from public, anon, authenticated;
grant execute on function public.sync_billing(text,text,text,int,text,text,timestamptz)
  to service_role;
