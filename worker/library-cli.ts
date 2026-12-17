import { access } from "node:fs/promises";
import { resolve, join } from "node:path";
import { closeStudioPools, StudioError, transaction } from "../lib/studio/db";
import { filesPresent, libraryFingerprint } from "../lib/library/release";
import type { LibraryVersion } from "../lib/library/types";
import { catalogue } from "../lib/library/catalogue";
import { planEnrichment } from "../lib/library/enrichment";
import {
  estimate,
  librarySnapshot,
  startLibrary,
} from "../lib/library/collection";
import { libraryTick, offlineLibrary } from "./library";

async function main() {
  const [command, location] = process.argv.slice(2);
  if (command === "enrichment") {
    const { target, history } = await transaction(async (db) => ({
      target: (await db.query("select monthly_target from studio.paco_library"))
        .rows[0].monthly_target,
      history: (
        await db.query(
          "select content->>'topic' as topic from studio.paco_versions order by created_at desc limit 200",
        )
      ).rows,
    }));
    console.table(
      planEnrichment(
        catalogue,
        location ? Number(location) : target,
        [],
        history,
      ),
    );
    return;
  }
  if (command === "estimate") {
    console.info(estimate());
    return;
  }
  if (command === "verify") {
    const versions = await transaction(
      async (db) =>
        (
          await db.query<LibraryVersion>(
            "select v.* from studio.paco_library_items i join studio.paco_library_versions v on v.id=i.current_id and v.episode_id=i.id order by i.id",
          )
        ).rows,
    );
    let valid = 0;
    for (const v of versions) {
      const ok =
        v.dossier.id === v.episode_id &&
        libraryFingerprint(v.dossier, v.media, v.model) === v.fingerprint &&
        (v.dossier.format !== "defi" ||
          Boolean(v.media.question && v.media.correction)) &&
        (await filesPresent(v.media));
      console.info(
        v.episode_id,
        "v" + v.revision,
        v.test_only ? "ESSAI" : "PRODUCTION",
        ok ? "Fichiers vérifiés" : "Fichiers absents ou altérés",
      );
      if (ok) valid++;
    }
    console.info(
      valid,
      "/",
      catalogue.length,
      "versions contrôlées avec leurs médias",
    );
    if (valid !== catalogue.length) process.exitCode = 1;
    return;
  }
  if (!["start", "status", "resume", "demo"].includes(command))
    throw new StudioError(
      "Choisis estimate, start, status, verify, resume, enrichment ou demo.",
    );
  if (command === "demo") {
    if (!offlineLibrary())
      throw new StudioError(
        "Démonstration réservée à Supabase local, PACO_RENDER_OFFLINE=true et diffusion coupée.",
      );
  } else if (location)
    throw new StudioError("Dossier accepté uniquement avec demo.");
  if (command !== "status") {
    await transaction(async (db) => {
      const { rowCount } = await db.query(
        "select from studio.paco_library_items where model is not null and model<>'simulation-locale'",
      );
      if (command === "demo" && rowCount)
        throw new StudioError(
          "Utilisez une base locale sans production réelle.",
        );
      await startLibrary(db, command === "resume");
    });
  }
  if (command === "demo") {
    const signal = new AbortController().signal;
    if (location) {
      const from = resolve(location);
      for (const { id } of [...catalogue].sort(
        (a, b) =>
          Number(/-(10|13|14|29)$/.test(b.id)) -
          Number(/-(10|13|14|29)$/.test(a.id)),
      )) {
        if (
          await access(join(from, id, "result.json")).then(
            () => true,
            () => false,
          )
        )
          await libraryTick(signal, { from, only: id });
      }
    } else
      while (await libraryTick(signal)) {
        console.info("Traitement privé terminé.");
      }
  }
  const status = await transaction((db) => librarySnapshot(db));
  console.table(
    status.items.map((i) => ({
      id: i.brief.id,
      état: i.state,
      version: i.version?.revision,
      secondes: i.version ? i.version.durationMs / 1000 : 0,
      blocage: i.reason,
    })),
  );
  console.info(
    "Production validable",
    status.items.filter((i) => i.state === "ready").length,
    "/ 30 · Démonstrations",
    status.items.filter((i) => i.state === "demo").length,
    "· Coût voix (€)",
    status.spent,
    "· Rédaction et recherche (USD)",
    status.spentUSD,
  );
}
main()
  .catch((e) => {
    console.error(
      e instanceof StudioError
        ? e.message
        : "Commande interrompue. Vérifiez la connexion privée, les migrations et le stockage.",
    );
    process.exitCode = 1;
  })
  .finally(closeStudioPools);
