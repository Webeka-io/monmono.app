-- Réservé à la base locale. Les lignes fictives sont annulées.
begin;
do $test$
declare
  tariff uuid;
  t timestamptz := '2090-02-01 00:01 Europe/Paris';
  sample paco_finance.calls;
begin
  if inet_server_addr() is not null or exists(select from paco_finance.calls
    where mode='live' and transport='gateway' and at_time>=t-interval '2 months') then
    raise exception 'local_empty_period_only';
  end if;
  insert into paco_finance.rates(mode,effective,actor,source,transport,gateway_scope,gateway_model,
    gateway_step,service_tier,max_usd,usd_input,usd_cached,usd_output)
    values('live',t-interval '1 year',gen_random_uuid(),'provider','gateway','local-live',
      'openai/gpt-4.1-mini','text','standard',1,0.0000004,0.0000001,0.0000016) returning id into tariff;
  insert into paco_finance.calls(mode,at_time,actor_hash,operation,tier,bucket,feature,vendor,model,
    currency,rate,provider_limit,provision,transport,gateway_scope,step,step_index,attempt,service_tier,technical)
    values('live',t,repeat('a',64),gen_random_uuid(),'free','text','chat','gateway','openai/gpt-4.1-mini',
    'USD',tariff,10000000,9342302,'gateway','local-live','text',1,1,'standard','reserved')
    returning * into sample;
  sample.id:=gen_random_uuid(); sample.operation:=gen_random_uuid();
  sample.provider_limit:=4950000; sample.gateway_scope:='other-live';
  insert into paco_finance.calls select sample.*;
  sample.id:=gen_random_uuid(); sample.operation:=gen_random_uuid(); sample.provider_limit:=1;
  begin
    insert into paco_finance.calls select sample.*;
    raise exception 'unbounded';
  exception when check_violation then
    if sqlerrm<>'paco_gateway_usd_limit' then raise; end if;
  end;
  sample.at_time:=t-interval '2 minutes';
  insert into paco_finance.calls select sample.*;
  update paco_finance.calls set confirmed_usd=0.0000004, byok=false,technical='success'
    where rate=tariff and provider_limit=4950000;
  sample.id:=gen_random_uuid(); sample.operation:=gen_random_uuid();
  sample.at_time:=t; sample.provider_limit:=4950000;
  begin
    insert into paco_finance.calls select sample.*;
    raise exception 'sub_micro_rounding';
  exception when check_violation then
    if sqlerrm<>'paco_gateway_usd_limit' then raise; end if;
  end;
  sample.provider_limit:=4949999;
  insert into paco_finance.calls select sample.*;
end
$test$;
rollback;
