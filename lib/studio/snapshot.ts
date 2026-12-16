import { existsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { live, transaction, StudioError } from "./db";
import type { Member } from "./admin";
import type { Snapshot } from "./types";
import { parisWindow } from "./make-http";

export function resources() {
  const dir = process.env.PACO_KIT_DIR;
  const kit =
    !!dir &&
    isAbsolute(dir) &&
    [
      "timeline.json",
      "manifeste.json",
      "Mon-Mono-Outro-v2.mp4",
      "Personnage/Paco-conseil.png",
    ].every((f) => existsSync(join(dir, f)));
  const keys = [
    "PACO_MAKE_KEY",
    "AI_GATEWAY_API_KEY",
    "ELEVENLABS_API_KEY",
    "ZERNIO_PROFILE_ID",
    "ZERNIO_API_KEY",
  ];
  if (process.env.SUPABASE_ENV !== "local") keys.push("PACO_MAKE_DATABASE_URL");
  if (!process.env.PACO_ANALYSIS_MODEL) keys.push("PACO_STUDIO_MODEL");
  const missing = keys.filter((k) => !process.env[k]);
  if (!kit) missing.push("PACO_KIT_DIR (worker)");
  return {
    kit,
    missing,
    live: live(),
    daily: Number(process.env.PACO_DAILY_BUDGET) || 0,
    monthly: Number(process.env.PACO_MONTHLY_BUDGET) || 0,
    retention: Number(process.env.PACO_RETENTION_DAYS) || 90,
  };
}

// No paths, provider responses, signed URLs, hashes of receipts or OAuth data in the snapshot.
export async function snapshot(who: Member): Promise<Snapshot> {
  return transaction(async (db) => {
    await db.query(
      "set transaction isolation level repeatable read, read only",
    );
    const rows = async (sql: string) => (await db.query(sql)).rows;
    const admin = who.role === "admin";
    const member = await db.query(
      "select role from studio.studio_members where user_id=$1",
      [who.userId],
    );
    if (member.rows[0]?.role !== who.role)
      throw new StudioError("Accès modifié. Reconnectez-vous.", 403);
    const settings = (
      await rows(
        "select paused,enabled from studio.paco_settings where singleton",
      )
    )[0];
    return {
      ...who,
      today: parisWindow(new Date()).day,
      episodes: await rows(
        "select id,rubric,current_version_id,created_at from studio.paco_episodes order by created_at desc,id",
      ),
      versions: await rows(
        "select id,episode_id,revision,content,fingerprint,created_by,created_at from studio.paco_versions order by revision desc",
      ),
      assets: await rows(
        "select id,version_id,sha256,duration_ms,technical,verified,test_only,created_at,srt,vtt from studio.paco_assets where kind='export' order by created_at desc",
      ),
      jobs: await rows(
        "select id,version_id,kind,progress,state,error,cost::float,attempts,created_at from studio.paco_render_jobs order by created_at desc",
      ),
      approvals: await rows(
        "select id,version_id,asset_id,sha256,user_id,review_id,created_at,revoked_at,fingerprint from studio.paco_approvals order by created_at desc",
      ),
      slots: await rows(
        "select id,day::text AS day,version_id,approval_id,scheduled_at,frozen_at,paused from studio.paco_slots order by day",
      ),
      deliveries: await rows(
        "select id,slot_id,platform,account_id,state,external_id,link,error,rearmed_at from studio.paco_deliveries order by created_at desc",
      ),
      attempts: admin
        ? await rows(
            "select id,delivery_id,created_at,received_at,outcome,external_id from studio.paco_attempts order by created_at desc",
          )
        : [],
      reviews: admin
        ? await rows(
            `select id,version_id,asset_id,user_id,created_at from studio.paco_reviews r
  where not exists(select from studio.paco_approvals where version_id=r.version_id and revoked_at>=r.created_at)
  and not exists(select from studio.paco_render_jobs where version_id=r.version_id and created_at>=r.created_at)
  order by created_at desc`,
          )
        : [],
      metrics: admin
        ? (
            await rows(
              "select d.platform,d.external_id,m.collected_at,m.source,m.metrics from studio.paco_metrics m join studio.paco_deliveries d on d.id=m.delivery_id order by m.collected_at desc",
            )
          ).map(({ metrics, ...fields }) => ({ ...fields, ...metrics }))
        : [],
      events: admin
        ? await rows(
            "select kind,detail,created_at,delivery_id from studio.paco_events order by created_at desc limit 100",
          )
        : [],
      settings: {
        ...resources(),
        ...settings,
        lastCheck:
          (
            await rows(
              "select created_at,checks from studio.paco_checks order by created_at desc limit 1",
            )
          )[0] ?? null,
        lastRun:
          (
            await rows(
              "select created_at from studio.paco_runs order by created_at desc limit 1",
            )
          )[0]?.created_at ?? null,
      },
    };
  });
}
