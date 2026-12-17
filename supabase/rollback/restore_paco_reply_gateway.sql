-- Rétablir seulement après les scripts restore_paco_goals et restore_paco_reply_turns.
-- Reprendre exactement le calcul validé de 00700, sans recréer de tarif,
-- débloquer de budget, modifier les réservations ou attester la voix privée.
  create or replace function paco_finance.reply_funded(
    env text, wallet text, stamp timestamptz, chars int, budget jsonb
  ) returns boolean language plpgsql stable set search_path='' as $fund$
  declare
    monthly bigint := (budget->>'monthly')::bigint;
    daily bigint := (budget->>'daily')::bigint;
    today date := (stamp at time zone 'Europe/Paris')::date;
    starts date := date_trunc('month',today::timestamp)::date;
    price paco_finance.rates;
    held bigint;
    replies bigint;
    all_today bigint;
  begin
    if monthly is null or monthly not between 1 and 999999990000
      or daily<=0 or chars is null or chars not between 1 and 300 then return false; end if;
    select * into price from paco_finance.rates r where r.mode=env and r.transport='gateway'
      and r.gateway_scope=wallet and r.gateway_model='elevenlabs/eleven-v4'
      and r.gateway_step='speech' and r.service_tier='standard' and r.effective<=stamp
      order by r.effective desc limit 1;
    if not found or price.usd_to_eur is null or price.usd_character*chars>price.max_usd
      or price.source='simulation' then return false; end if;
    held:=ceil(price.max_usd*price.usd_to_eur*1000000);
    select coalesce(sum(paco_finance.exposure(c)) filter(where c.operation=c.voice_session),0),
        coalesce(sum(paco_finance.exposure(c)) filter(where c.at_time>=today::timestamp at time zone 'Europe/Paris'),0)
      into replies,all_today from paco_finance.calls c
      where c.mode=env and c.bucket='voice' and c.at_time>=starts::timestamp at time zone 'Europe/Paris'
         and c.at_time<(starts+interval '1 month') at time zone 'Europe/Paris';
    return replies+held<=monthly and (daily is null or all_today+held<=daily);
  end
  $fund$;
