// Local command only. Uses the real weekly queue and the offline renderer in
// a fresh database. No accounts, reviews, signatures or slots are created.
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { z } from "zod";
import { authConfig } from "../app/auth/config";
import { closeStudioPools } from "../lib/studio/db";
import { storageReady } from "../lib/studio/storage";
import { createStudioDatabase } from "../tests/studio-database";
import { processJob, takeJob } from "./jobs";
import { simulatedScripts } from "./simulate-scripts";
import { weeklyTick } from "./weekly";

async function simulate() {
  const date = z.iso.date().safeParse(process.argv[2]);
  if (!date.success)
    throw Error("Indique la date de départ au format AAAA-MM-JJ.");
  if (
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.NODE_ENV === "production" ||
    authConfig()?.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    process.env.PACO_PUBLISH_ENABLED === "true" ||
    process.env.PACO_TIKTOK_ENABLED === "true"
  )
    throw Error(
      "La simulation exige Supabase local et la diffusion désactivée.",
    );

  globalThis.fetch = async () => {
    throw Error("Sorties réseau interdites en simulation.");
  };
  const dir = await mkdtemp(join(tmpdir(), "paco-semaine-"));
  Object.assign(process.env, {
    PACO_STORAGE: "local",
    PACO_LOCAL_STORAGE_DIR: dir,
    PACO_RENDER_OFFLINE: "true",
    PACO_PUBLISH_ENABLED: "false",
    PACO_TIKTOK_ENABLED: "false",
  });
  if (!(await storageReady())) throw Error("Stockage local indisponible.");
  console.info("Simulation privée non publiable · Dossier", dir);
  // A date Monday–Sunday selects the following Monday. Use noon UTC to
  // stay on the same Paris civil day on both DST transition Sundays.
  const day = new Date(date.data + "T12:00:00Z");
  const friday = new Date(day);
  friday.setUTCDate(day.getUTCDate() + 4 - ((day.getUTCDay() + 6) % 7));
  const sunday = new Date(friday);
  sunday.setUTCDate(friday.getUTCDate() + 2);
  const scripts = simulatedScripts(friday.toISOString().slice(0, 10));
  const generate: NonNullable<Parameters<typeof weeklyTick>[1]> = async ({
    day,
    rubric,
  }) => {
    const script = scripts[(new Date(day).getUTCDay() + 6) % 7];
    if (script.rubric !== rubric) throw Error("Rubrique simulée incompatible.");
    return { content: script.content, model: "simulation-locale" };
  };
  const cleanup: (() => Promise<void>)[] = [];
  try {
    await createStudioDatabase({ after: (fn) => cleanup.push(fn) });
    const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
    await db.connect();
    cleanup.unshift(() => db.end());
    await db.query(
      "update studio.paco_settings set preparation=true, notifications=false, paused=true, enabled=false",
    );
    // Two schedulers on Friday, then resume from persistent state without
    // retaining any pooled connection or in-memory job.
    await Promise.all([
      weeklyTick(friday, generate),
      weeklyTick(friday, generate),
    ]);
    await closeStudioPools();
    for (let i = 0; i < 8; i++) {
      await weeklyTick(friday, generate);
      const job = await takeJob();
      if (job) console.info(job.content.topic, await processJob(job));
    }
    await Promise.all([
      weeklyTick(sunday, generate),
      weeklyTick(sunday, generate),
    ]);
    const proposals = (
      await db.query(`select p.day::text,p.rubric,p.state,p.reason,
      v.content,a.path,a.duration_ms,a.sha256,a.test_only,a.srt,a.vtt,a.poster_path,a.technical
      from studio.paco_proposals p left join studio.paco_versions v on v.id=p.version_id
      left join studio.paco_assets a on a.id=p.asset_id order by p.day`)
    ).rows;
    const reminders = (
      await db.query(
        "select message, ready, blocked from studio.paco_reminders",
      )
    ).rows;
    const slots = (await db.query("select id from studio.paco_slots")).rowCount;
    if (slots || proposals.some((p) => p.path && !p.test_only))
      throw Error("Contrôle d’isolation de la simulation échoué.");
    await writeFile(
      join(dir, "semaine.json"),
      JSON.stringify(
        { simulation: true, proposals, reminders, slots },
        null,
        2,
      ),
      { flag: "wx", mode: 0o600 },
    );
    console.table(
      proposals.map(({ day, state, reason }) => ({ day, state, reason })),
    );
    console.info(
      reminders[0]?.message ?? "Aucun rappel interne",
      "· 0 créneau · 0 envoi",
    );
    if (
      reminders.length !== 1 ||
      reminders[0].ready !== 7 ||
      proposals.length !== 7 ||
      new Set(proposals.map((p) => p.day)).size !== 7 ||
      new Set(proposals.map((p) => p.sha256)).size !== 7 ||
      proposals.some(
        (p) =>
          p.state !== "ready" ||
          p.technical?.ok !== true ||
          p.sha256 !== p.technical.sha256 ||
          !p.poster_path ||
          !p.vtt ||
          !p.srt,
      )
    )
      process.exitCode = 1;
  } finally {
    for (const fn of cleanup) await fn();
  }
}

simulate().catch((error) => {
  console.error(
    error instanceof Error && error.constructor === Error
      ? error.message
      : "Simulation interrompue. Vérifie le cluster local et les migrations.",
  );
  process.exitCode = 1;
});
