import type { PoolClient } from "pg";
import { z } from "zod";
import { consumeQuota, transaction } from "./db";
import {
  json,
  lowerUuid,
  makeError,
  readForm,
  receipt,
  runId,
  tokenHash,
  validExternalId,
  verifyToken,
} from "./make-http";

const schema = z.strictObject({
  day: z.iso.date(),
  run_id: runId,
  delivery_id: lowerUuid,
  platform: z.enum(["instagram", "facebook", "youtube"]),
  outcome: z.enum(["submitted", "unknown", "download_failed"]),
  external_id: z.string().max(100).optional(),
});
type Form = z.infer<typeof schema>;

function state(form: Form) {
  if (form.outcome === "submitted" && form.external_id) return "submitted";
  if (form.outcome === "download_failed") return "failed_before_send";
  return "unknown";
}

async function apply(db: PoolClient, token: string, form: Form | number) {
  // Use only the token to identify the attempt. The caller cannot select a
  // different destination or inspect whether a delivery UUID exists.
  const {
    rows: [at],
  } = await db.query(
    `
    select a.id,a.delivery_id,a.run_id,a.token_hash,a.received_at,a.receipt_hash,
           a.expires_at <= clock_timestamp() expired,d.state,d.platform,s.day::text as day,
           (d.rearmed_at is not null and a.created_at<d.rearmed_at) stale
      from studio.paco_attempts a
      join studio.paco_deliveries d on d.id=a.delivery_id
      join studio.paco_slots s on s.id=d.slot_id
     where a.token_hash=$1 and d.platform<>'tiktok'
     for update of d,a`,
    [tokenHash(token)],
  );
  if (!at || !verifyToken(token, at.token_hash))
    return json({ error: "unauthorized" }, 401);
  async function reject(status: number) {
    await db.query(
      "insert into studio.paco_events(kind,delivery_id,detail) values ('receipt_rejected',$1,$2)",
      [at.delivery_id, at.day],
    );
    return json({ error: "receipt_rejected" }, status);
  }
  if (typeof form === "number") return reject(form);
  if (
    form.delivery_id !== at.delivery_id ||
    form.platform !== at.platform ||
    form.day !== at.day ||
    form.run_id !== at.run_id
  )
    return reject(401);
  if (at.expired) return reject(410);
  if (at.stale) return reject(409);
  await consumeQuota(db, "result:" + at.id, 180);
  const hash = tokenHash(JSON.stringify(form));
  const result = state(form);
  if (at.received_at) {
    if (hash === at.receipt_hash) return json({ ok: true, state: result });
    return reject(409);
  }
  if (at.state !== "claimed") return reject(409);
  if (
    (form.outcome === "download_failed" && form.platform !== "youtube") ||
    (form.external_id &&
      (form.outcome !== "submitted" ||
        !validExternalId(form.platform, form.external_id)))
  )
    return reject(422);
  const error =
    result === "unknown"
      ? "receipt_unknown"
      : result === "failed_before_send"
        ? "download_failed"
        : null;
  await db.query("savepoint record_result");
  try {
    await db.query(
      `update studio.paco_deliveries set state=$2,error=$3,external_id=$4,
      updated_at=clock_timestamp() where id=$1`,
      [at.delivery_id, result, error, form.external_id || null],
    );
    await db.query(
      `update studio.paco_attempts set received_at=clock_timestamp(),outcome=$2,
      receipt_hash=$3,external_id=$4 where id=$1`,
      [at.id, form.outcome, hash, form.external_id || null],
    );
    await db.query(
      "insert into studio.paco_events(kind,delivery_id,detail) values($1,$2,$3)",
      [error ?? "receipt_submitted", at.delivery_id, at.day],
    );
  } catch (e) {
    if (!(e instanceof Error && "code" in e && e.code === "23505")) throw e;
    await db.query("rollback to savepoint record_result");
    return reject(409);
  }
  return json({ ok: true, state: result });
}

export async function makeResult(request: Request) {
  try {
    const token = receipt(request);
    // Attribute malformed receipts only after verifying the opaque token.
    const form = await readForm(request, schema).catch((error: unknown) => {
      const status = makeError(error).status;
      if (status >= 500) throw error;
      return status;
    });
    // Keep accepting authenticated receipts for sends already issued before
    // an emergency stop. This endpoint can never mint a publication grant.
    return await transaction((db) => apply(db, token, form), "make");
  } catch (error) {
    return makeError(error);
  }
}
