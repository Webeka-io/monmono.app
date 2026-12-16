import { randomUUID, randomBytes } from "node:crypto";
import type { TestContext } from "node:test";
import { Client } from "pg";
import { fingerprint } from "@/lib/studio/fingerprint";
import { accounts, type Content } from "@/lib/studio/types";

export function fixtureContent(): Content {
  return {
    topic: "Lecture de la route",
    objective: "Mieux observer",
    level: "Débutant",
    question: "Où portes-tu ton regard ?",
    answer: "Je regarde aussi au loin.",
    explanation: "Varie la portée du regard pour anticiper.",
    scene: "Route dégagée, sans usager.",
    transcript: "",
    visuals: "Route",
    subtitles: "",
    voice: "Paco",
    music: "Instrumentale",
    thumbnail: "Route",
    hashtags: "#PermisB",
    claim: "advice",
    rights: "cleared",
    rightsUntil: "2099-12-31",
    sources: [],
    instagram: { caption: "Regarde aussi au loin." },
    facebook: { title: "Anticiper", description: "Varie la portée du regard." },
    youtube: {
      title: "Observer pour anticiper",
      description: "Regarde loin devant.",
      made_for_kids: false,
      contains_synthetic_media: false,
    },
  };
}

export async function makeFixture(
  t: TestContext,
  day: string,
  content = fixtureContent(),
) {
  if (!t || !day) throw new Error("Contexte de test requis");
  const local = new URL(process.env.PACO_DATABASE_URL!);
  if (
    process.env.VERCEL ||
    process.env.SUPABASE_ENV !== "local" ||
    local.host !== "127.0.0.1:54322" ||
    !/^\/test_[a-f0-9]{32}$/.test(local.pathname)
  )
    throw new Error("Base de test éphémère locale requise");
  const userId = randomUUID(),
    episodeId = randomUUID(),
    versionId = randomUUID(),
    assetId = randomUUID();
  const slotId = randomUUID(),
    reviewId = randomUUID(),
    approvalId = randomUUID(),
    originalId = randomUUID();
  const sha256 = randomBytes(32).toString("hex");
  const path = versionId + "/" + assetId + ".mp4";
  const hash = fingerprint(content);
  const db = new Client({ connectionString: local.href });
  await db.connect();
  try {
    await db.query("begin");
    await db.query("insert into auth.users(id) values($1)", [userId]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [userId],
    );
    await db.query(
      "update studio.paco_settings set enabled=true,paused=false,updated_by=$1",
      [userId],
    );
    await db.query(
      "insert into studio.paco_episodes(id,rubric,created_by) values($1,'defi',$2)",
      [episodeId, userId],
    );
    await db.query(
      "insert into studio.paco_versions(id,episode_id,revision,content,fingerprint,created_by) values($1,$2,1,$3,$4,$5)",
      [versionId, episodeId, content, hash, userId],
    );
    await db.query(
      "update studio.paco_episodes set current_version_id=$1 where id=$2",
      [versionId, episodeId],
    );
    await db.query(
      "insert into studio.paco_assets(id,version_id,path,kind) values($1,$2,$3,'original')",
      [originalId, versionId, versionId + "/" + originalId + ".mp4"],
    );
    await db.query(
      `insert into studio.paco_assets(id,version_id,path,kind,sha256,duration_ms,technical,verified,test_only)
      values($1,$2,$3,'export',$4,20000,jsonb_build_object('ok',true,'sha256',$4::text),true,false)`,
      [assetId, versionId, path, sha256],
    );
    await db.query(
      `insert into studio.paco_render_jobs(version_id,kind,original_id,dedup_key,state,progress,attempts,output_id)
      values($1,'import',$2,$3,'done',100,1,$4)`,
      [versionId, originalId, sha256, assetId],
    );
    await db.query(
      "insert into studio.paco_reviews(id,version_id,asset_id,user_id,sha256) values($1,$2,$3,$4,$5)",
      [reviewId, versionId, assetId, userId, sha256],
    );
    await db.query(
      `insert into studio.paco_approvals(id,version_id,asset_id,user_id,sha256,fingerprint,accounts,review_id)
      values($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        approvalId,
        versionId,
        assetId,
        userId,
        sha256,
        hash,
        accounts,
        reviewId,
      ],
    );
    await db.query(
      `insert into studio.paco_slots(id,day,version_id,approval_id,scheduled_at)
      values($1,$2,$3,$4,($2::date + time '18:00') at time zone 'Europe/Paris')`,
      [slotId, day, versionId, approvalId],
    );
    for (const [platform, account] of Object.entries(accounts)) {
      await db.query(
        `insert into studio.paco_deliveries(slot_id,platform,account_id,state)
          values($1,$2,$3,'pending')`,
        [slotId, platform, account],
      );
    }
    await db.query("commit");
  } finally {
    await db.end();
  }
  return {
    userId,
    episodeId,
    versionId,
    assetId,
    slotId,
    reviewId,
    approvalId,
    sha256,
    path,
    content,
  };
}
