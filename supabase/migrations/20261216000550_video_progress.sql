-- Historique privé par compte, épisode et version. Une réponse est définitive
-- pour cette version. Les lectures ultérieures ne changent pas le résultat.
create table studio.paco_video_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  episode_id text not null,
  version_id uuid not null,
  position_ms integer not null default 0 check (position_ms between 0 and 180000),
  started_at timestamptz not null default now(),
  watched_at timestamptz,
  choice smallint check (choice between 0 and 2),
  correct boolean,
  answered_at timestamptz,
  goal_saved_at timestamptz,
  feeling text check (feeling in ('alone','help','hard')),
  updated_at timestamptz not null default now(),
  primary key(user_id,version_id),
  foreign key(episode_id,version_id) references studio.paco_library_versions(episode_id,id),
  check ((choice is null)=(correct is null) and (choice is null)=(answered_at is null))
);
create index video_progress_episode on studio.paco_video_progress(episode_id,version_id);
alter table studio.paco_video_progress enable row level security;
revoke all on studio.paco_video_progress from public,anon,authenticated,service_role,paco_worker,paco_make;
grant select,insert,update(position_ms,watched_at,choice,correct,answered_at,goal_saved_at,feeling,updated_at)
  on studio.paco_video_progress to paco_admin;
create policy video_owner on studio.paco_video_progress for all to paco_admin
  using (user_id = nullif(current_setting('studio.video_user',true),'')::uuid)
  with check (user_id = nullif(current_setting('studio.video_user',true),'')::uuid);
