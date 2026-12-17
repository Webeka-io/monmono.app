-- Stop new replies in the application first. Keep immutable paid reservations.
do $rollback$
declare
  rpc regprocedure := 'public.paco_gateway_action(text,text,jsonb)'::regprocedure;
  body text;
begin
  set local lock_timeout='3s';
  body:=pg_get_functiondef(rpc);
  execute regexp_replace(body,'    -- begin daily reply.*?-- end daily reply',$match$    if feature_name='voice' then$match$);
  if (select md5(prosrc) from pg_proc where oid=rpc) is distinct from '82c05ea54e2fc1123158032340f039c2'
    then raise exception 'paco_gateway_reservation_drift'; end if;
  drop function public.paco_reply_action(uuid,text,jsonb);
  drop function paco_finance.reply_funded(text,text,timestamptz,int,jsonb);
  -- Keep replay protection and the original ON DELETE CASCADE while disabled.
  drop policy replies_owner on public.paco_reply_decisions;
  revoke select(user_id,practice_day,turn_id,offered,listened_at,outcome) on public.paco_reply_decisions from authenticated;
  revoke all on public.paco_reply_decisions from service_role;
  alter table public.paco_reply_decisions set schema paco_voice;
end
$rollback$;
