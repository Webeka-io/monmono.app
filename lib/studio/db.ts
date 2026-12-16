import { Pool, type PoolClient, type PoolConfig } from "pg";
import { createHash } from "node:crypto";
import { authConfig } from "@/app/auth/config";

type Scope = "admin" | "worker" | "make";
const names = {
  admin: "PACO_DATABASE_URL",
  worker: "PACO_WORKER_DATABASE_URL",
  make: "PACO_MAKE_DATABASE_URL",
} as const;
const roles = {
  admin: "paco_admin",
  worker: "paco_worker",
  make: "paco_make",
} as const;
const pools = new Map<string, Pool>();
export class StudioError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function production() {
  const cfg = authConfig();
  return (
    cfg?.SUPABASE_ENV === "production" &&
    process.env.NODE_ENV === "production" &&
    !process.env.NODE_TEST_CONTEXT &&
    (process.env.VERCEL_ENV === "production" ||
      (!process.env.VERCEL_ENV &&
        !process.env.VERCEL &&
        process.env.PACO_WORKER_ENV === "production" &&
        !!process.env.PACO_WORKER_DATABASE_URL)) &&
    cfg.APP_URL === "https://www.monmono.app" &&
    /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(
      cfg.NEXT_PUBLIC_SUPABASE_URL,
    ) &&
    (process.env.PACO_STUDIO_TIMEZONE ?? "Europe/Paris") === "Europe/Paris"
  );
}
export function live() {
  return production() && process.env.PACO_PUBLISH_ENABLED === "true";
}

function connection(scope: Scope): PoolConfig {
  const cfg = authConfig();
  const invalid = new StudioError(
    "Connexion privée du Studio indisponible.",
    503,
  );
  if (!cfg) throw invalid;
  if (
    cfg.SUPABASE_ENV === "local" &&
    !process.env.VERCEL &&
    !process.env.VERCEL_ENV
  ) {
    const url = new URL(
      process.env.PACO_DATABASE_URL ||
        "postgres://postgres@127.0.0.1:54322/postgres",
    );
    if (
      url.host !== "127.0.0.1:54322" ||
      !/^\/(postgres|test_[a-f0-9]{32})$/.test(url.pathname)
    )
      throw invalid;
    return {
      host: "127.0.0.1",
      port: 54322,
      user: "postgres",
      password:
        decodeURIComponent(url.password) ||
        process.env.LOCAL_DB_PASSWORD ||
        "postgres",
      database: url.pathname.slice(1),
    };
  }
  const raw = process.env[names[scope]];
  if (!raw || cfg.SUPABASE_ENV === "local") throw invalid;
  const url = new URL(raw);
  const ref = new URL(cfg.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  const direct = url.hostname === "db." + ref + ".supabase.co";
  const pooled =
    url.hostname.endsWith(".pooler.supabase.com") &&
    url.username.endsWith("." + ref);
  if (
    !/^postgres(ql)?:$/.test(url.protocol) ||
    (!direct && !pooled) ||
    !url.password ||
    url.pathname !== "/postgres" ||
    url.username.split(".")[0] !== roles[scope]
  )
    throw invalid;
  return {
    host: url.hostname,
    port: Number(url.port || 5432),
    database: "postgres",
    user: url.username,
    password: decodeURIComponent(url.password),
    ssl: {
      rejectUnauthorized: true,
      ...(process.env.PACO_DB_CA
        ? { ca: process.env.PACO_DB_CA.replaceAll("\\n", "\n") }
        : {}),
    },
  };
}

export async function closeStudioPools() {
  const current = [...pools.values()];
  pools.clear();
  await Promise.all(current.map((p) => p.end()));
}

export async function transaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  scope: Scope = "admin",
): Promise<T> {
  const options = connection(scope);
  const key = scope + ":" + options.database;
  let pool = pools.get(key);
  if (!pool) {
    pool = new Pool({
      ...options,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
      allowExitOnIdle: true,
      max: 5,
    });
    pool.on("error", () => console.error("STUDIO_POOL"));
    pools.set(key, pool);
  }
  const db = await pool.connect();
  let failed = false;
  try {
    await db.query("begin");
    await db.query("set local role " + roles[scope]);
    await db.query(
      "set local search_path = pg_catalog; set local timezone='UTC'; set local statement_timeout='12s'; set local lock_timeout='8s'; set local idle_in_transaction_session_timeout='30s'",
    );
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback").catch(() => {
      failed = true;
    });
    throw e;
  } finally {
    db.release(failed);
  }
}

export async function rateLimit(
  key: string,
  limit: number,
  scope: Scope = "make",
) {
  await transaction((db) => consumeQuota(db, key, limit), scope);
}

// Keep the quota check on the same connection as the authenticated lookup.
// The caller must let a 429 abort the transaction so the counter stays capped.
export async function consumeQuota(db: PoolClient, key: string, limit: number) {
  const hash = createHash("sha256").update(key).digest("hex");
  const res = await db.query(
    "insert into studio.paco_limits as l (key,stamp,hits) values ($1,date_trunc('minute',statement_timestamp()),1) on conflict(key) do update set stamp=excluded.stamp,hits=case when l.stamp=excluded.stamp then l.hits+1 else 1 end returning hits",
    [hash],
  );
  if (res.rows[0].hits > limit)
    throw new StudioError("Trop de demandes. Réessayez dans une minute.", 429);
}
