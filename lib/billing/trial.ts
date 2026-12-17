import { z } from "zod";
import type { User } from "@supabase/supabase-js";
import { offer } from "./offer";
import type { Plan } from "./policy";

type Env = Record<string, string | undefined>;
type VerifiedUser = Pick<
  User,
  "created_at" | "email_confirmed_at" | "email" | "is_anonymous"
>;

const start = z.iso.datetime();
const time = z.iso.datetime({ offset: true });
function launch(env: Env) {
  const iso = start.safeParse(env.PACO_TRIAL_START);
  return iso.success ? Date.parse(iso.data) : Number.NaN;
}

export function trialOpen(env: Env = process.env, now = Date.now()) {
  return launch(env) <= now;
}

// Existing students start at launch. Later signups start at account creation.
// Neither a new session nor a profile edit can renew the grant.
export function trialUntil(
  user: VerifiedUser | null,
  env: Env = process.env,
  now = Date.now(),
) {
  if (
    !user?.email ||
    user.is_anonymous ||
    !time.safeParse(user.email_confirmed_at).success ||
    !time.safeParse(user.created_at).success
  )
    return null;
  const created = Date.parse(user.created_at);
  const begins = Math.max(created, launch(env));
  const end = begins + offer.trialDays * 86400000;
  return begins <= now &&
    Date.parse(user.email_confirmed_at!) <= now &&
    now < end
    ? new Date(end).toISOString()
    : null;
}

// Trials apply to learning features only. Voice seconds and Stripe always
// use the original entitlement, even though the exam is unlocked.
export function canTryPremium(
  plan: Plan,
  row: { status: string | null; paid_until?: string | null } | null,
  env: Env = process.env,
  now = Date.now(),
) {
  return (
    plan === "free" && !row?.status && !row?.paid_until && trialOpen(env, now)
  );
}
