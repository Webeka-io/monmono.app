-- Keep the partial index ordered by the actual next local evaluation.
create function paco_push.next_window() returns trigger language plpgsql set search_path='' as $$
declare local_stamp timestamp; start_at timestamp;
begin
 if new.enabled and new.next_at is not null then
   local_stamp=new.next_at at time zone new.timezone;
   start_at=local_stamp::date+new.local_time;
   if local_stamp>=start_at+interval '30 minutes' then start_at=start_at+interval '1 day'; end if;
   if local_stamp<start_at then new.next_at=start_at at time zone new.timezone; end if;
 end if;
 return new;
end $$;
create trigger push_window before insert or update of next_at,timezone,local_time on paco_push.preferences
 for each row execute function paco_push.next_window();

-- Retain a deduplication marker even when a dispatch dies during provider I/O.
create function paco_push.mark_uncertain() returns trigger language plpgsql set search_path='' as $$
begin
 insert into paco_push.processed values(new.student,sha256(convert_to(new.event,'UTF8'))) on conflict do nothing;
 return new;
end $$;
create trigger push_uncertain after update of state on paco_push.deliveries
 for each row when (new.state='unknown' and new.category<>'test') execute function paco_push.mark_uncertain();

-- Meaningful activity only. This optional signal must not affect a student's
-- exercise, practice or chat transaction if reminders are unavailable.
create function paco_push.record_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update paco_push.preferences set activity=now() where student=new.user_id and enabled;
 return new;
exception when others then return new;
end $$;
create trigger push_exercise after insert on public.exercise_attempts
 for each row execute function paco_push.record_activity();
create trigger push_message after insert on public.messages
 for each row when (new.role='user') execute function paco_push.record_activity();
create trigger push_practice after insert on public.practice_attempts
 for each row execute function paco_push.record_activity();

-- An expired login must still be able to sign this installation out. Only
-- the server can present the digest derived from its host-only HttpOnly cookie.
create function public.push_detach(p_device text) returns void language sql security definer set search_path='' as $$
 select paco_push.revoke_device(p_device)
$$;
revoke all on function paco_push.next_window(),paco_push.mark_uncertain(),paco_push.record_activity(),public.push_detach(text)
 from public,anon,authenticated,service_role;
grant execute on function public.push_detach(text) to service_role;
