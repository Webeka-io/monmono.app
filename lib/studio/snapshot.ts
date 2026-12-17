import { existsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { live, transaction, StudioError } from "./db";
import type { Member } from "./admin";
import { limits } from "../../worker/budget";
import { voiceEstimate } from "../../worker/studio-rates";
import { gatewayRoute } from "../ai/gateway";
import type { Snapshot } from "./types";
import { parisWindow } from "./make-http";

export function resources(paired = false) {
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
    ...(paired ? [] : ["PACO_MAKE_KEY"]),
    "ZERNIO_PROFILE_ID",
    "ZERNIO_API_KEY",
  ];
  if (process.env.SUPABASE_ENV !== "local") keys.push("PACO_MAKE_DATABASE_URL");

  const missing = keys.filter((k) => !process.env[k]);
  const route = gatewayRoute("studio");
  if (!route.ok) missing.push(route.reason);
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
        "select paused,enabled,preparation,notifications,prepare_at,remind_at from studio.paco_settings where singleton",
      )
    )[0];
    const pairing =
      process.env.PACO_MAKE_PAIRING === "enabled" &&
      process.env.PACO_MAKE_KEY === undefined;
    const paired =
      pairing &&
      !!(
        await rows(
          "select exists(select 1 from studio.paco_make_pairing) as paired",
        )
      )[0].paired;
    const allowPairing =
      admin &&
      pairing &&
      !paired &&
      !settings.enabled &&
      settings.paused &&
      !live();
    const requestId = process.env.PACO_MAKE_REQUEST_ID || "";
    return {
      ...who,
      now: new Date().toISOString(),
      weeks: await rows(
        "select monday::text from studio.paco_weeks order by monday desc",
      ),
      proposals: await rows(
        "select id,monday::text,day::text,rubric,state,episode_id,version_id,job_id,asset_id,instruction,attempts,next_try,reason,model from studio.paco_proposals order by day",
      ),
      reminders: admin
        ? await rows(
            "select monday::text,ready,blocked,message,email_state,created_at from studio.paco_reminders order by monday desc limit 12",
          )
        : [],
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
            `select id,version_id,asset_id,user_id,created_at,exists(select from studio.paco_attestations where review_id=r.id) as attested from studio.paco_reviews r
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
        ...resources(paired),
        makePairing: !admin
          ? undefined
          : paired
            ? "paired"
            : allowPairing
              ? "ready"
              : undefined,
        makeConnectUrl:
          allowPairing &&
          /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(requestId)
            ? "https://eu1.make.com/1026124/credentials-requests/inbox?requestId=" +
              requestId
            : undefined,
        ...settings,
        worker_login: !!(
          await rows(
            "select rolcanlogin from pg_roles where rolname='paco_worker'",
          )
        )[0]?.rolcanlogin,
        health: admin
          ? await rows(
              `select component,checked_at,success_at,ok,detail,remedy,
              (select max((details->>'validatedAt')::timestamptz) from studio.paco_costs
                where provider=component and details->>'gateway'='true' and details->>'context'='worker') as "validatedAt"
               from studio.paco_heartbeats order by component`,
            )
          : [],
        usage: admin
          ? await rows(`with costs as (
        select coalesce(p.day::text, pm.day::text, nullif(c.label,''),'Voix antérieures') as episode, c.*
        from studio.paco_costs c left join studio.paco_proposals p on 'week/'||p.id::text=c.label
        left join studio.paco_proposals pm on pm.job_id::text=c.label
        where c.created_at>=date_trunc('month',now(),'Europe/Paris'))
        select episode as label,count(*) filter(where provider='astra')::int as calls,
        sum(coalesce((details->>'inputTokens')::int,0)+coalesce((details->>'outputTokens')::int,0))::int as tokens,
        coalesce(sum(estimate_usd) filter(where details->>'status' is distinct from 'reserved'),0)::float as usd,
        coalesce(sum(coalesce(actual,reserved)) filter(where provider='voice' and details->>'status' is distinct from 'reserved'),0)::float as "voiceEUR",
        coalesce(sum((details->>'provisionUSD')::numeric) filter(where details->>'status'='reserved'),0)::float as "pendingUSD",
        count(*) filter(where details->>'status'='confirmed')::int as confirmed,
        count(*) filter(where details->>'status'='byok')::int as byok,
        count(*) filter(where settled_at is null)::int as uncertain from costs group by episode order by episode`)
          : [],
        costs: admin
          ? (
              await rows(`select t.provider,coalesce(sum(coalesce(c.actual,c.reserved)) filter(where c.created_at>=date_trunc('day',now(),'Europe/Paris')),0)::float as day,
        coalesce(sum(coalesce(c.actual,c.reserved)),0)::float as month,sum(c.actual)::float as actual,
        count(c.request_key) filter(where c.settled_at is null)::int as uncertain
        from (values('astra'),('search'),('voice')) t(provider)
        left join studio.paco_costs c on (c.provider=t.provider or (t.provider='search' and c.details->>'search'='true')) and c.created_at>=date_trunc('month',now(),'Europe/Paris') group by t.provider`)
            ).map((c) => ({
              ...c,
              ...limits(c.provider),
              weekEstimate:
                c.provider === "voice"
                  ? voiceEstimate(10500)
                  : c.provider === "astra"
                    ? 21
                    : 7,
            }))
          : [],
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
