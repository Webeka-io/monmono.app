-- Après annulation de behavior.sql, sur cluster éphémère. Le lanceur engage
-- ensuite deux clients distincts, synchronisés par le verrou de la RPC.
do $fixture$
declare
  actor constant uuid := 'ee000000-0000-4000-8000-000000000001';
  student constant uuid := 'ee000000-0000-4000-8000-000000000002';
begin
  if inet_server_addr() is not null or current_setting('listen_addresses')<>'' then
    raise exception 'local_socket_only';
  end if;
  insert into auth.users(id,created_at,email,email_confirmed_at,is_anonymous)
    values(actor,now(),'admin-race@example.invalid',now(),false),
          (student,now(),'student-race@example.invalid',now(),false);
  insert into studio.studio_members(user_id,role) values(actor,'admin');
  perform public.paco_gateway_action('test','price', jsonb_build_object('user',actor,'effective',clock_timestamp()) ||
    '{"scope":"monmono-race-test","serviceTier":"standard","source":"simulation","fxSource":"fixture",
      "fx":"1","step":"text","model":"openai/gpt-4.1-mini","input":"0.0000004","cached":"0.0000001",
      "output":"0.0000016","maxUsd":"0.04"}');
  with inserted as (
    insert into public.quotas(id,user_id,feature)
    select ('ee100000-0000-4000-8000-00000000000'||i)::uuid,student,'chat' from generate_series(1,2) i
    returning id
  )
  insert into billing_private.quota_operations(id,mode,tier,fingerprint,day_cap,month_cap,window_start,window_end)
   select id,'test','free',repeat('e',64),3,30,now()-interval '1 day',now()+interval '1 day' from inserted;
end
$fixture$;

create function public.gateway_race_test(n int) returns jsonb language sql set search_path='' as $$
  select public.paco_gateway_action('test','reserve',jsonb_build_object(
    'operation',('ee100000-0000-4000-8000-00000000000'||n)::uuid) ||
    '{"user":"ee000000-0000-4000-8000-000000000002","scope":"monmono-race-test","serviceTier":"standard",
      "tier":"free","bucket":"text","feature":"chat","step":"text","model":"openai/gpt-4.1-mini",
      "maxInput":65536,"maxOutput":450,"caps":{"global":50000,"text":50000}}')
$$;
revoke all on function public.gateway_race_test(int) from public;
