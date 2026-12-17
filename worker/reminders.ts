import { createClient } from "@supabase/supabase-js";
import type { PoolClient } from "pg";
import { z } from "zod";
import { authConfig } from "../app/auth/config";
import { production, transaction } from "../lib/studio/db";
import { fingerprint } from "../lib/studio/fingerprint";
import { exportExists } from "../lib/studio/storage";
import type { Content } from "../lib/studio/types";
import { exactRender } from "../lib/studio/weekly-review";

type Mail = { adminId: string; subject: string; text: string };
type Day = {
  day: string;
  state: string | null;
  occupied: boolean;
  path: string | null;
  sha256: string | null;
  test_only: boolean | null;
};

export function mailConfig() {
  const { PACO_RESEND_KEY: key, PACO_REMINDER_FROM: from } = process.env;
  return production() &&
    process.env.PACO_EMAIL_ENABLED === "true" &&
    key &&
    from &&
    z.email().safeParse(from).success &&
    /@([a-z0-9-]+\.)*monmono\.app$/i.test(from)
    ? { key, from }
    : null;
}

export async function designatedAdmin(db: PoolClient) {
  const id = process.env.PACO_REMINDER_ADMIN_ID;
  if (!id || !z.uuid().safeParse(id).success) return null;
  const { rowCount } = await db.query(
    "select 1 from studio.studio_members where user_id=$1 and role='admin'",
    [id],
  );
  return rowCount === 1 ? id : null;
}

// Le destinataire vient du compte Auth vérifié, jamais d'un champ de texte de l'épisode.
async function send(monday: string, mail: Mail) {
  const cfg = authConfig(),
    params = mailConfig();
  if (!cfg || !params) return "failed";
  const client = createClient(
    cfg.NEXT_PUBLIC_SUPABASE_URL,
    cfg.SUPABASE_SECRET_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(6000),
          }),
      },
    },
  );
  const {
    data: { user },
  } = await client.auth.admin.getUserById(mail.adminId);
  if (
    !user?.email_confirmed_at ||
    user.id !== mail.adminId ||
    !z.email().safeParse(user.email).success
  )
    return "failed";
  const allowed = await transaction(
    async (db) =>
      (await designatedAdmin(db)) === mail.adminId &&
      (
        await db.query(
          "select notifications from studio.paco_settings where singleton",
        )
      ).rows[0].notifications,
    "worker",
  );
  if (!allowed) return "disabled";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      authorization: "Bearer " + params.key,
      "content-type": "application/json",
      "Idempotency-Key": "paco-reminder/" + monday,
    },
    body: JSON.stringify({
      from: params.from,
      to: [user.email],
      subject: mail.subject,
      text: mail.text,
    }),
  });
  if (!response.ok) return response.status >= 500 ? "unknown" : "failed";
  return z.object({ id: z.uuid() }).safeParse(await response.json()).success
    ? "sent"
    : "unknown";
}

async function due(db: PoolClient, monday: string, now: Date) {
  const { rows } = await db.query<{ notifications: boolean }>(
    `
    select s.notifications from studio.paco_weeks w cross join studio.paco_settings s
     where w.monday=$1 and ($2::timestamptz at time zone 'Europe/Paris')::date=w.monday-1
     and ($2::timestamptz at time zone 'Europe/Paris')::time>=s.remind_at::time
     and not exists(select from studio.paco_reminders where monday=w.monday)`,
    [monday, now],
  );
  if (!rows.length) return null;
  const days = await db.query<
    Day & {
      versionId: string;
      contentHash: string;
      content: Content | null;
      assetId: string;
      jobId: string;
      technical: Record<string, unknown> | null;
    }
  >(
    `
    select d.day::text,p.state,s.day is not null as occupied,a.path,a.sha256,a.test_only,
      v.id as "versionId",v.fingerprint as "contentHash",v.content,j.id as "jobId",a.id as "assetId",a.technical
    from (select $1::date+i as day from generate_series(0,6) i) d
    left join studio.paco_slots s on s.day=d.day
    left join studio.paco_proposals p on p.day=d.day and p.monday=$1
    left join studio.paco_episodes e on e.id=p.episode_id and e.rubric=p.rubric and e.current_version_id=p.version_id
    left join studio.paco_versions v on v.id=e.current_version_id and v.episode_id=e.id
    left join studio.paco_render_jobs j on j.id=p.job_id and j.version_id=v.id and j.state='done' and j.kind='render'
      and not exists(select from studio.paco_render_jobs x where x.version_id=v.id and x.state in ('running','queued'))
    left join studio.paco_assets a on a.id=j.output_id and a.id=p.asset_id and a.version_id=j.version_id
      and a.kind='export' and a.verified and a.technical->>'ok'='true'
    order by d.day`,
    [monday],
  );
  // Recheck the binding on both reads, including after object storage I/O.
  // The bytes can be intact even though the reviewed script has changed.
  for (const d of days.rows) {
    if (
      d.state === "ready" &&
      (!d.sha256 ||
        !d.content ||
        !d.technical ||
        d.path !== d.versionId + "/" + d.assetId + ".mp4" ||
        fingerprint(d.content) !== d.contentHash ||
        !exactRender({ ...d, sha256: d.sha256 }, d.technical))
    )
      d.path = null;
  }
  return { days: days.rows, notifications: rows[0].notifications };
}

export function digest(days: Day[], checked: Map<string, string>) {
  let ready = 0,
    local = false;
  const blocked: string[] = [];
  for (const d of days) {
    if (d.occupied) continue;
    if (
      d.state === "ready" &&
      d.path &&
      d.sha256 &&
      checked.get(d.path) === d.sha256
    ) {
      ready++;
      local ||= d.test_only === true;
    } else {
      const reason =
        d.state === "blocked"
          ? "préparation bloquée"
          : d.state === "ready"
            ? "export absent ou invalide"
            : "préparation inachevée";
      blocked.push(d.day + " · " + reason);
    }
  }
  const subject = ready + " vidéo" + (ready === 1 ? "" : "s") + " à vérifier";
  const message = [
    subject,
    ...blocked,
    local ? "Essais locaux non publiables." : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { subject, message, ready, blocked: blocked.length };
}

export async function remind(
  monday: string,
  now: Date,
  capture?: (mail: Mail) => Promise<void>,
): Promise<void> {
  const snapshot = await transaction((db) => due(db, monday, now), "worker");
  if (!snapshot) return;
  // Aucune transaction ouverte pendant les téléchargements. Relecture au moment de réserver.
  const checked = new Map<string, string>();
  await Promise.all(
    snapshot.days.map(async (d) => {
      if (
        !d.occupied &&
        d.state === "ready" &&
        d.path &&
        d.sha256 &&
        (!d.test_only || authConfig()?.SUPABASE_ENV === "local") &&
        (await exportExists(d.path, d.sha256))
      )
        checked.set(d.path, d.sha256);
    }),
  );
  const mail = await transaction(async (db) => {
    const current = await due(db, monday, now);
    if (!current) return;
    const { ready, blocked, message, subject } = digest(current.days, checked);
    const adminId = await designatedAdmin(db);
    const test = !!capture && authConfig()?.SUPABASE_ENV === "local";
    const state =
      !current.notifications ||
      (!test && process.env.PACO_EMAIL_ENABLED !== "true")
        ? "disabled"
        : adminId && (test || mailConfig())
          ? "unknown"
          : "failed";
    // L'état inconnu est durable avant le POST. Ni un arrêt ni une réponse perdue ne provoquent un autre envoi.
    const { rowCount } = await db.query(
      `insert into studio.paco_reminders(monday,admin_id,ready,blocked,message,email_state,created_at)
      values($1,$2,$3,$4,$5,$6,$7) on conflict(monday) do nothing`,
      [monday, adminId, ready, blocked, message, state, now],
    );
    if (rowCount && state === "unknown" && adminId)
      return {
        adminId,
        subject,
        text:
          message +
          "\n\n" +
          authConfig()!.APP_URL +
          "/admin/studio-paco?semaine=" +
          monday,
      };
  }, "worker");
  if (!mail) return;
  const status = await (
    capture ? capture(mail).then(() => "sent") : send(monday, mail)
  ).catch(() => "unknown");
  await transaction(
    (db) =>
      db.query(
        "update studio.paco_reminders set email_state=$2 where monday=$1 and email_state='unknown'",
        [monday, status],
      ),
    "worker",
  );
}
