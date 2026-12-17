-- Reconstitution locale de la fonction texte contrôlée par empreinte. Jamais en production.
create function public.paco_text_grant(p_id uuid,p_max integer,p_cap integer)
returns boolean language plpgsql security definer set search_path='' as $sql$
declare
  deadline constant timestamptz := timestamptz '2027-01-13 22:59:00+00';
begin
  if p_max is null or p_max not between 1 and 50000 or p_cap is null
    or p_cap not between p_max and 15000000 or clock_timestamp()>=deadline
    then return false; end if;
  -- Null is a read-only availability check. A dispatch requires a real id.
  if p_id is null then
    return not exists(select 1 from studio.paco_limits
      where key='coach:v1:openai' and hits>p_cap-p_max);
  end if;
  perform 1 from billing_private.quota_operations op join public.quotas q using(id)
    where op.id=p_id and op.mode='live' and op.text_usd_micros is null
      and q.feature in ('chat','analysis') and q.success is null
      and q.created_at>clock_timestamp()-interval '2 minutes'
    for update of op,q;
  if not found or clock_timestamp()>=deadline then return false; end if;
  insert into studio.paco_limits as l(key,stamp,hits)
    values ('coach:v1:openai',clock_timestamp(),p_max)
    on conflict(key) do update set hits=l.hits+excluded.hits,stamp=excluded.stamp
      where l.hits<=p_cap-p_max and clock_timestamp()<deadline;
  if not found then return false; end if;
  update billing_private.quota_operations set text_usd_micros=p_max where id=p_id;
  return true;
end $sql$;
revoke all on function public.paco_text_grant(uuid,int,int) from public,anon,authenticated,service_role;
grant execute on function public.paco_text_grant(uuid,int,int) to service_role;
-- Montants, personnes et dates fictifs. L'écart entre les deux compteurs est volontaire.
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','first@example.invalid'),
 ('00000000-0000-4000-8000-000000000002','second@example.invalid');
insert into public.entitlements(user_id) select id from auth.users;
insert into paco_voice.credits(student,tier,used) values ('00000000-0000-4000-8000-000000000001','free',61);
insert into studio.paco_limits(key,stamp,hits) values('coach:v1:openai',now(),23000);
with reserved as (
  insert into public.quotas(user_id,feature,success,request_id)
    select '00000000-0000-4000-8000-000000000001','chat',true,gen_random_uuid()
    from generate_series(1,6) returning id
)
insert into billing_private.quota_operations(id,mode,tier,text_usd_micros,fingerprint,window_start,window_end)
  select id,'live','trial',2500,repeat('b',64),now(),now()+interval '168 hours' from reserved;
