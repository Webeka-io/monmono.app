import { libraryLimits } from "./limits";
import { allowance } from "../../worker/budget";
import type { PoolClient } from "pg";
import { catalogue, catalogueSchema, collectionId } from "./catalogue";
import { StudioError } from "../studio/db";
import type { LibrarySnapshot, LibraryRow, LibraryVersion } from "./types";
import { parisWindow } from "../studio/make-http";
import { authentic } from "./release";

const pilots = ["paco-app-10", "paco-app-13", "paco-app-14", "paco-app-29"];
export function estimate() {
  const seconds = catalogue.reduce((n, x) => n + x.seconds, 0);
  const characters = Math.ceil(
    (seconds - catalogue.length * 4.6 - 12 * 4) * 15,
  );
  const unit = Number(process.env.PACO_COST_PER_CHARACTER);
  return {
    characters,
    usd:
      Math.ceil(
        catalogue.length *
          (allowance("research") +
            allowance("script") +
            allowance("check") +
            0.01) *
          100,
      ) / 100,
    requests: catalogue.length * 3,
    searches: catalogue.length,
    minutes: Math.round(seconds / 6) / 10,
    voice:
      unit > 0 && Number.isFinite(unit)
        ? Math.ceil(unit * characters * 100) / 100
        : null,
  };
}
// Ne réinitialise jamais un lot, même lors d'un deuxième clic ou d'une évolution du manifeste.
export async function startLibrary(
  db: PoolClient,
  resume = false,
  demo = process.env.SUPABASE_ENV === "local" &&
    process.env.PACO_RENDER_OFFLINE === "true",
) {
  await db.query("select id from studio.paco_library where id=$1 for update", [
    collectionId,
  ]);
  const briefs = catalogueSchema.parse(catalogue);
  for (const [index, b] of briefs.entries()) {
    const pilot = pilots.indexOf(b.id);
    await db.query(
      "insert into studio.paco_library_items(id,collection_id,brief,priority) values ($1,$2,$3,$4) on conflict do nothing",
      [b.id, collectionId, b, pilot < 0 ? index + 10 : pilot],
    );
  }
  const { rows } = await db.query(
    "select brief from studio.paco_library_items where collection_id=$1 order by id",
    [collectionId],
  );
  if (!catalogueSchema.safeParse(rows.map((r) => r.brief)).success)
    throw new StudioError(
      "Catalogue différent du lot initial. Reprise suspendue.",
    );
  const activated = await db.query(
    "update studio.paco_library set active=true,mode=$2,activated_at=coalesce(activated_at,now()) where id=$1 and (mode is null or mode=$2)",
    [collectionId, demo ? "demo" : "production"],
  );
  if (!activated.rowCount)
    throw new StudioError(
      "Isolez les démonstrations de la base de production.",
    );
  if (resume)
    await db.query(`update studio.paco_library_items i set state='queued',next_try=now(),reason=''
 where state='blocked' and attempts<3 and not exists(select from studio.paco_costs c
 where c.label='library/'||i.id and c.settled_at is null)`);
}
export async function librarySnapshot(
  db: PoolClient,
  userId?: string,
): Promise<LibrarySnapshot> {
  const {
    rows: [s],
  } = await db.query(
    "select active,enabled,notice from studio.paco_library where id=$1",
    [collectionId],
  );
  const { rows } = await db.query(
    `select i.id,i.state,i.reason,i.attempts,i.instruction,i.published_id,i.published_at,
 (select row_to_json(v) from studio.paco_library_versions v where v.id=i.current_id) as version,
 exists(select from studio.paco_library_reviews r where r.user_id=$1 and r.version_id=i.current_id) as reviewed,
 coalesce((select json_agg(json_build_object('id',v.id,'revision',v.revision) order by v.revision desc)
 from studio.paco_library_versions v join studio.paco_library_decisions d on d.version_id=v.id and d.decision='approve' where v.episode_id=i.id),'[]') as approvals
 from studio.paco_library_items i`,
    [userId],
  );
  const {
    rows: [cost],
  } =
    await db.query(`select coalesce(sum(greatest(characters,(details->>'voiceCredits')::int)),0)::int as credits,coalesce(sum(coalesce(actual,reserved)) filter(where provider='voice'),0)::float as spent,
 coalesce(sum(estimate_usd),0)::float as "spentUSD",count(*) filter(where settled_at is null)::int as pending from studio.paco_costs where label like 'library/%'`);
  const items = catalogue.map((brief): LibraryRow => {
    const row = rows.find((r) => r.id === brief.id);
    if (!row)
      return {
        brief,
        state: "idle",
        reason: "",
        instruction: "",
        attempts: 0,
        published_id: null,
        published_at: null,
        version: null,
        approvals: [],
        reviewed: false,
      };
    const version: LibraryVersion | null = row.version;
    const expired =
      version &&
      !version.test_only &&
      !authentic(version, parisWindow(new Date()).day);
    return {
      brief,
      state: expired ? "blocked" : row.state,
      reason: expired ? "Preuves ou export à réexaminer." : row.reason,
      attempts: row.attempts,
      instruction: row.instruction,
      published_id:
        expired && row.published_id === version?.id ? null : row.published_id,
      published_at: row.published_at,
      approvals: row.approvals,
      reviewed: row.reviewed,
      version: version
        ? {
            id: version.id,
            episode_id: brief.id,
            revision: version.revision,
            dossier: version.dossier,
            model: version.model,
            created_at: version.created_at,
            test_only: version.test_only,
            fingerprint: version.fingerprint,
            durationMs: version.media.master.durationMs,
            chapters: version.media.chapters,
          }
        : null,
    };
  });
  return {
    ...s,
    limits: libraryLimits,
    appLive: process.env.PACO_APP_ENABLED === "true",
    items,
    estimate: estimate(),
    ...cost,
  };
}
