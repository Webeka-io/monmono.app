-- Une soumission stable du débrief ou du vocal, sans stocker son contenu.
-- Les anciens clients et les autres fonctions conservent reserve_quota.
alter table public.quotas add column request_id uuid;
create unique index quotas_request on public.quotas(user_id,feature,request_id)
  where request_id is not null and success is distinct from false;

create function public.reserve_identified_quota(
  p_user_id uuid, p_feature text, p_limit int, p_rate int, p_request_id uuid
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  reservation uuid;
begin
  if p_request_id is null or p_feature is null or p_feature not in ('analysis','audio') then
    raise exception 'usage_input' using errcode = 'PT400';
  end if;
  -- Même verrou que la réservation V1. La limite quotidienne et le débit
  -- par minute restent communs à tous les clients, avec ou sans UUID.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_feature,0));
  if exists (
    select 1 from public.quotas where user_id = p_user_id and feature = p_feature
      and request_id = p_request_id and success is distinct from false
  ) then
    raise exception 'usage_duplicate' using errcode = 'PT409';
  end if;

  reservation := public.reserve_quota(p_user_id,p_feature,p_limit,p_rate);
  if reservation is not null then
    update public.quotas set request_id = p_request_id
     where id = reservation and user_id = p_user_id and feature = p_feature;
  end if;
  return reservation;
end;
$$;
revoke all on function public.reserve_identified_quota(uuid,text,int,int,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.reserve_identified_quota(uuid,text,int,int,uuid) to service_role;
