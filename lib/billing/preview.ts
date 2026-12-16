import { released } from "../library/release";
import { today, type Profile } from "../model";
import { transaction } from "../studio/db";
import { exportExists } from "../studio/storage";
import { voiceLedger, voiceBudget } from "../vocal/ledger";
import { authorizedVoice, allowance } from "../vocal/policy";
import { examAvailable } from "../vocal/context";
import { z } from "zod";

export async function availablePreview(profile: Profile, version?: string) {
  if (
    !profile.ready ||
    process.env.PACO_APP_ENABLED !== "true" ||
    (version !== undefined && !z.uuid().safeParse(version).success)
  )
    return null;
  const row = await transaction(async (db) => {
    const rows = (await released(db, today(), version)).filter(
      (v) =>
        v.dossier.gearbox === "all" || v.dossier.gearbox === profile.gearbox,
    );
    return rows.find((v) => v.dossier.skill === "giratoires") ?? rows[0];
  });
  if (!row) return null;
  const files = [
    row.media.master,
    row.media.question,
    row.media.correction,
  ].filter((f) => f != null);
  if (
    !(await Promise.all(files.map((c) => exportExists(c.path)))).every(Boolean)
  )
    return null;
  return {
    version: row.id,
    title: row.dossier.title,
    skill: row.dossier.skill,
  };
}

export async function oralAvailable(userId: string, profile: Profile) {
  const budget = voiceBudget();
  if (
    !profile.ai ||
    !profile.ready ||
    !budget ||
    !authorizedVoice(userId) ||
    !examAvailable()
  )
    return false;
  const state = await voiceLedger(
    userId,
    { plan: "free", limit: allowance("free") },
    budget,
  );
  return state.available && !state.active && !state.error;
}
