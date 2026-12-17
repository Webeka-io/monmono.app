-- A stale device can retry an old UUID even once the conversation and journal
-- have been erased. Only retain an account-scoped digest until account erasure.
create schema paco_privacy;
revoke all on schema paco_privacy from public,anon,authenticated,service_role;
create table paco_privacy.forgotten_turns (
  user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint bytea not null check(octet_length(fingerprint)=32),
  primary key(user_id,fingerprint)
);
alter table paco_privacy.forgotten_turns enable row level security;
revoke all on paco_privacy.forgotten_turns from public,anon,authenticated,service_role;

create function paco_privacy.remember_ids() returns trigger
  language plpgsql security definer set search_path='' as $$
begin
  -- During an Auth cascade the parent no longer exists. Never recreate
  -- markers. Fail a simultaneous forget promptly if Auth owns this lock.
  perform 1 from auth.users where id=old.user_id for key share nowait;
  if not found then return old; end if;
  if current_setting('transaction_isolation') not in ('read committed','read uncommitted')
    then raise exception 'paco_requires_fresh_snapshot'; end if;
  -- DELETE owns the conversation row. This query sees turns that finished
  -- inserting while the DELETE was waiting for their key-share locks.
  insert into paco_privacy.forgotten_turns(user_id,fingerprint)
    select distinct m.user_id,sha256(uuid_send(m.user_id)||uuid_send(m.id))
      from public.messages m where m.user_id=old.user_id and m.conversation_id=old.id
    on conflict do nothing;
  return old;
end $$;

create function paco_privacy.prevent_replay() returns trigger
  language plpgsql security definer set search_path='' as $$
begin
  if current_setting('transaction_isolation') not in ('read committed','read uncommitted')
    then raise exception 'paco_requires_fresh_snapshot'; end if;
  -- Lock before checking. If a forget wins, wait for the markers to commit.
  perform 1 from public.conversations
    where user_id=new.user_id and id=new.conversation_id for key share;
  if exists(
    select from paco_privacy.forgotten_turns
    where user_id=new.user_id and fingerprint=sha256(uuid_send(new.user_id)||uuid_send(new.id))
  ) then raise exception 'paco_forgotten_turn' using errcode='PT409'; end if;
  return new;
end $$;
revoke all on function paco_privacy.remember_ids(),paco_privacy.prevent_replay()
  from public,anon,authenticated,service_role;
create trigger paco_remember_ids before delete on public.conversations
  for each row execute function paco_privacy.remember_ids();
create trigger paco_prevent_replay before insert or update of user_id,id on public.messages
  for each row execute function paco_privacy.prevent_replay();
