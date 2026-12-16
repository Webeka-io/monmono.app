import { StudioError, transaction } from "./db";

// Driver messages can contain connection details. Only log known categories.
export function connectionIssue(error: unknown) {
  if (error instanceof StudioError) return "CONFIG";
  if (!(error instanceof Error)) return "UNKNOWN";
  const code = "code" in error ? error.code : null;
  switch (code) {
    case "SELF_SIGNED_CERT_IN_CHAIN":
    case "UNABLE_TO_GET_ISSUER_CERT_LOCALLY":
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "CERT_HAS_EXPIRED":
    case "ERR_TLS_CERT_ALTNAME_INVALID":
    case "ENOTFOUND":
    case "ENETUNREACH":
    case "ECONNREFUSED":
    case "ECONNRESET":
    case "ETIMEDOUT":
    case "28P01":
    case "28000":
    case "42501":
    case "42P01":
    case "53300":
      return code;
  }
  if (/tenant or user not found/i.test(error.message)) return "POOLER_TENANT";
  if (/password authentication failed/i.test(error.message)) return "PASSWORD";
  if (/max clients|pool_size/i.test(error.message)) return "POOL_FULL";
  if (/timeout|timed out/i.test(error.message)) return "TIMEOUT";
  return "UNKNOWN";
}

export async function checkStudioAccess() {
  return transaction(async (db) => {
    await db.query("set transaction read only");
    const result = await db.query<{ ready: boolean }>(
      "select exists(select 1 from studio.studio_members where role = 'admin') as ready",
    );
    return result.rows[0].ready;
  });
}
