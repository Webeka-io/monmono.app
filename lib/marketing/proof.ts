import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import {
  canonical,
  capiConfig,
  fbpPattern,
  fbcPattern,
  uaPattern,
} from "./config";
import { marketing } from "./store";
import { expires, revision, type Decision } from "./policy";

const name = "mm-ad-proof";
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export type DecisionRecord = {
  at: string | null;
  choice: Decision | "unknown";
};
export async function proof() {
  const token = (await cookies()).get(name)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : undefined;
}
export async function consent(user: string | undefined, choice?: Decision) {
  const previous = await proof();
  // Repeating a valid acceptance must not erase an in-flight checkout or
  // extend the lifetime of consent. Withdrawal always invalidates it.
  if (previous && choice === "accepted") {
    const existing = await marketing<DecisionRecord>("read", {
      user,
      ref: previous,
    });
    if (existing.choice === "accepted" && existing.at)
      return {
        choice: existing.choice,
        version: revision,
        at: Date.parse(existing.at),
      };
  }
  const raw = choice ? randomBytes(32).toString("hex") : undefined;
  const row =
    choice && raw
      ? await marketing<DecisionRecord>("consent", {
          user,
          previous,
          ref: digest(raw),
          choice,
        })
      : previous
        ? await marketing<DecisionRecord>("read", { user, ref: previous })
        : null;
  const at = row?.at ? Date.parse(row.at) : 0;
  if (raw && at && choice === row?.choice)
    (await cookies()).set(name, raw, {
      secure: true,
      sameSite: "lax",
      httpOnly: true,
      path: "/",
      expires: new Date(expires(at)),
    });
  return { choice: row?.choice ?? "unknown", version: revision, at };
}

export function browserSignals(
  input: { ua?: string | null; fbp?: string; fbc?: string },
  now = Date.now(),
) {
  function check(value: string | undefined, pattern: RegExp) {
    if (!value || !pattern.test(value)) return;
    const time = Number(value.split(".")[2]);
    if (time <= now && now - time < 90 * 86400000) return value;
  }
  const ua = input.ua;
  if (!ua || !uaPattern.test(ua) || /stripe|@/i.test(ua)) return null;
  const fbp = check(input.fbp, fbpPattern),
    fbc = check(input.fbc, fbcPattern);
  return fbp || fbc ? { ua, fbp, fbc } : null;
}
type BrowserAction =
  | { action: "register" }
  | { action: "checkout"; id: string; created: number; amount: number };
export async function capture(
  req: Request,
  user: string,
  action: BrowserAction,
) {
  try {
    if (
      !capiConfig() ||
      new URL(req.url).origin !== canonical ||
      req.headers.get("origin") !== canonical
    )
      return;
    const ref = await proof();
    if (!ref) return;
    const record = await marketing<DecisionRecord>("read", { ref, user });
    if (record?.choice !== "accepted" || !record.at) return;
    const jar = await cookies();
    const marker = jar.get("mm-ad-ok")?.value;
    const stamp = String(Date.parse(record.at));
    if (marker !== stamp + ".home" && marker !== stamp + ".premium") return;
    // No measurement cookie is read before the original decision is verified.
    const signals = browserSignals({
      ua: req.headers.get("user-agent"),
      fbp: jar.get("_fbp")?.value,
      fbc: jar.get("_fbc")?.value,
    });
    if (!signals) {
      await marketing("skip", { reason: "missing_context" });
      return;
    }
    const data =
      action.action === "register"
        ? { url: marker.endsWith(".premium") ? "/premium" : "/" }
        : {
            url: "/premium",
            session: digest(action.id),
            amount: action.amount,
            created: new Date(action.created * 1000).toISOString(),
          };
    await marketing(action.action, { ref, user, ...signals, ...data });
  } catch {
    /* An optional measurement failure never changes the business outcome. */
  }
}
export async function confirmRegistration(user: string) {
  try {
    if (capiConfig()) await marketing("confirm", { user });
  } catch {
    /* The maintenance pass reconciles original, still eligible registrations. */
  }
}
export async function accountChange(user?: string) {
  try {
    const ref = await proof();
    if (!ref) return;
    const jar = await cookies();
    const decision = await marketing<DecisionRecord>("read", { ref, user });
    if (decision.choice === "refused") return;
    if (user && decision.choice === "accepted") return;
    await marketing("revoke", { ref });
    for (const key of [name, "mm-ad-ok", "_fbp", "_fbc"]) {
      jar.delete(key);
      if (key.startsWith("_fb"))
        jar.set(key, "", {
          path: "/",
          domain: "monmono.app",
          maxAge: 0,
          secure: true,
        });
    }
  } catch {
    /* A mismatched account still fails the server authorization check. */
  }
}
