import { setTimeout as sleep } from "node:timers/promises";
import { reconcileMake } from "../lib/studio/make-reconcile";
import { processJob, sweepUncommitted, takeJob } from "./jobs";
import { runTiktok } from "./tiktok";

import { weeklyTick } from "./weekly";
import { reconcileStudio } from "./studio-reconcile";
import { heartbeat } from "./health";
import { libraryTick } from "./library";

const once = process.argv.includes("--once");
const controller = new AbortController();
const { signal } = controller;
for (const name of ["SIGINT", "SIGTERM"])
  process.once(name, () => controller.abort());

// La réconciliation et les seuls ordres TikTok de Make restent réactifs
// pendant un rendu long. Aucun minuteur ne lance de publication principale.
async function maintenance() {
  let next = 0;
  do {
    if (Date.now() >= next) {
      next = Date.now() + 60_000;
      await heartbeat(new Date()).catch(() => failure("PACO_HEALTH"));
      await reconcileMake().catch(() => failure("PACO_RECONCILE"));
      await sweepUncommitted().catch(() => failure("PACO_CLEANUP"));
    }
    const busy = await runTiktok().catch(() => failure("PACO_TIKTOK"));
    if (!once && !busy)
      await sleep(3000, undefined, { signal }).catch(() => {});
  } while (!once && !signal.aborted);
}

function failure(code: string) {
  console.error(code);
  if (once) process.exitCode = 1;
}

async function render() {
  do {
    try {
      const job = await takeJob();
      if (job) {
        const state = await processJob(
          job,
          AbortSignal.any([signal, AbortSignal.timeout(30 * 60_000)]),
        );
        console.info("PACO_RENDER", job.id, state);
        if (once && state !== "done") process.exitCode = 1;
      } else if (!(await libraryTick(signal)) && !once)
        await sleep(2000, undefined, { signal }).catch(() => {});
    } catch {
      failure("PACO_WORKER");
      if (!once) await sleep(5000, undefined, { signal }).catch(() => {});
    }
  } while (!once && !signal.aborted);
}

// Rédaction hors transaction et indépendante du rendu. Aucun départ social.
async function editorial() {
  do {
    await weeklyTick(new Date(), undefined, undefined, signal).catch(() =>
      failure("PACO_WEEK"),
    );
    if (!once) await sleep(15000, undefined, { signal }).catch(() => {});
  } while (!once && !signal.aborted);
}
// Do not delay the publication, rendering or heartbeat loops on a receipt GET.
async function receipts() {
  do {
    await reconcileStudio("worker", signal).catch(() => {
      if (!signal.aborted) failure("PACO_GATEWAY_RECEIPTS");
    });
    if (!once) await sleep(60000, undefined, { signal }).catch(() => {});
  } while (!once && !signal.aborted);
}
Promise.all([maintenance(), render(), editorial(), receipts()]).catch(() => {
  failure("PACO_STOP");
  controller.abort();
});
