import { z } from "zod";
import { offer } from "../billing/offer";
import {
  canonical,
  capiConfig,
  fbcPattern,
  fbpPattern,
  uaPattern,
} from "./config";

const maxAge = 6 * 86400; // Keep a day's margin on Meta's seven-day limit.
// The v2 queue admits only a verified checkout or an invoice with amount_paid
// exactly 999 EUR cents. It does not store a price per event. Stop dispatch
// if the catalogue changes until a new queue contract preserves that evidence.
const paidCents = 999;
const currency = "eur";
const maxClaims = 25;
const maxAttempts = 5;
const lease = z.object({ id: z.uuidv4(), lease: z.uuidv4() });
const conversion = lease
  .extend({
    event_id: z.uuidv4(),
    event_name: z.enum([
      "CompleteRegistration",
      "InitiateCheckout",
      "Subscribe",
    ]),
    event_time: z.int().positive(),
    url: z.enum(["/", "/premium"]),
    ua: z.string().regex(uaPattern),
    fbc: z.string().regex(fbcPattern).optional(),
    fbp: z.string().regex(fbpPattern).optional(),
    attempts: z.int().min(1).max(maxAttempts),
  })
  .refine(
    (row) =>
      row.event_id !== row.id &&
      row.event_id !== row.lease &&
      !!(row.fbc || row.fbp) &&
      row.ua.trim().length > 0 &&
      !/\bstripe\b/i.test(row.ua) &&
      (row.event_name === "CompleteRegistration" || row.url === "/premium"),
  );
type Conversion = z.infer<typeof conversion>;
type Transport = (url: string, options: RequestInit) => Promise<Response>;
type Store = (
  action: "claim" | "check" | "finish",
  input?: Record<string, unknown>,
) => Promise<unknown>;
type Credentials = NonNullable<ReturnType<typeof capiConfig>>;

function payload({
  event_name,
  event_id,
  event_time,
  url,
  ua,
  fbp,
  fbc,
}: Conversion) {
  // Checkout and the first invoice are both verified against this single,
  // full-price offer before insertion. Never serialize a queue row directly.
  return {
    event_name,
    event_id,
    event_time,
    action_source: "website",
    event_source_url: canonical + url,
    user_data: { client_user_agent: ua, fbp, fbc },
    ...(event_name === "CompleteRegistration"
      ? {}
      : {
          custom_data: {
            value: paidCents / 100,
            currency: currency.toUpperCase(),
          },
        }),
  };
}

const receipt = z.object({
  events_received: z.literal(1),
  error: z.never().optional(),
});

async function deliver(
  row: Conversion,
  { version, pixel, token }: Credentials,
  request: Transport,
) {
  // One event per request. Keep credentials out of the URL and do not follow redirects.
  const body = new FormData();
  body.set("data", JSON.stringify([payload(row)]));
  body.set("access_token", token);
  try {
    const response = await request(
      "https://graph.facebook.com/" + version + "/" + pixel + "/events",
      {
        method: "POST",
        body,
        cache: "no-store",
        redirect: "manual",
        credentials: "omit",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (response.status === 429) return "rate_limited";
    if (response.status >= 500) return "server_error";
    if (response.status === 401 || response.status === 403)
      return "unauthorized";
    if (!response.ok) return "bad_request";
    return receipt.safeParse(await response.json()).success
      ? "accepted"
      : "invalid_response";
  } catch (error) {
    // Network exceptions and Graph messages may contain request data.
    return error instanceof SyntaxError ? "invalid_response" : "network";
  }
}

export async function dispatchConversions(
  store: Store,
  request: Transport,
  env: Record<string, string | undefined> = process.env,
) {
  const credentials = capiConfig(env);
  const counts = { accepted: 0, failed: 0, retry: 0 };
  if (!credentials || offer.cents !== paidCents || offer.currency !== currency)
    return { enabled: false, ...counts };

  for (let i = 0; i < maxClaims; i++) {
    const raw = await store("claim");
    if (raw === null) break;
    const ticket = lease.safeParse(raw);
    if (!ticket.success) throw new Error("META_INVALID_LEASE");

    const row = conversion.safeParse(raw).data;
    let reason:
      | Awaited<ReturnType<typeof deliver>>
      | "invalid_context"
      | "expired"
      | "revoked";
    if (!row) reason = "invalid_context";
    else if ((await store("check", ticket.data)) !== true) reason = "revoked";
    else {
      // The SQL lease and original consent have just been checked, including on retries.
      const age = Math.floor(Date.now() / 1000) - row.event_time;
      if (age < 0) reason = "invalid_context";
      else if (age >= maxAge) reason = "expired";
      else reason = await deliver(row, credentials, request);
    }
    const transient =
      reason === "network" ||
      reason === "rate_limited" ||
      reason === "server_error";
    const state =
      reason === "accepted"
        ? "accepted"
        : transient && row && row.attempts < maxAttempts
          ? "retry"
          : "failed";
    // SQL owns the next eligible time and the lease. A crash never mints a new event_id.
    await store("finish", { ...ticket.data, state, reason });
    counts[state]++;
    if (
      transient ||
      reason === "bad_request" ||
      reason === "unauthorized" ||
      reason === "invalid_response"
    )
      break;
  }
  return { enabled: true, ...counts };
}
