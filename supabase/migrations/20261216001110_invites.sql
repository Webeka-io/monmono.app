-- Optional Premium statistics reuse account export, opt-out purge and RLS.
alter table public.product_events drop constraint product_events_event_check;
alter table public.product_events add constraint product_events_event_check check (
  event in ('onboarding','debrief','recommended','preparation')
  or event ~ '^premium_(view|click|checkout|activation)_(home|debrief|voice|video|progress|exam|settings)$'
);
-- Lock the profile during insertion so that a simultaneous withdrawal either
-- blocks this event or deletes it as part of the existing opt-out purge.
create function public.check_offer_consent() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.profiles p where p.user_id=new.user_id
    and (p.data #> '{profile,analytics}')='true'::jsonb for share;
  if not found then return null; end if;
  return new;
end $$;
revoke all on function public.check_offer_consent() from public, anon, authenticated;
create trigger premium_opt_in before insert on public.product_events
  for each row when (left(new.event,8)='premium_')
  execute function public.check_offer_consent();
