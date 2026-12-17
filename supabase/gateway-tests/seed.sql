-- Cluster local privé du lanceur seulement, ancien schéma sans Gateway.
do $seed$
declare
  historical uuid;
begin
  if inet_server_addr() is not null or current_setting('listen_addresses')<>'' then
    raise exception 'local_socket_only';
  end if;
  insert into paco_finance.rates(mode,effective,actor,source,fx,input_price,cached_price,output_price,
       audio_price,transcript_price,credit_price,covered)
    values('test','2018-01-01',gen_random_uuid(),'simulation',1000000,400000,100000,1600000,
      1000000,2000000,0,true) returning id into historical;
  -- Deux opérations historiques dont une en cours au moment de la migration.
  insert into paco_finance.calls(id,mode,at_time,actor_hash,operation,tier,bucket,feature,vendor,
      model,currency,rate,provider_limit,provision,estimated,actual)
  select ('dd000000-0000-4000-8000-00000000000'||i)::uuid,'test','2018-01-02',repeat('c',64),
    gen_random_uuid(),'free','text','chat','openai','gpt-4.1-mini','USD',historical,10000,10000,
    case when i=1 then 500 end,case when i=1 then 400 end from generate_series(1,2) i;
end
$seed$;
