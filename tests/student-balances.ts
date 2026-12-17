import {
  quotaVersion,
  type Balance,
  type QuotaState,
  type QuotaSummary,
} from "../lib/billing/quotas";

export function studentBalances(free: boolean, exhaust = false): QuotaSummary {
  const expiry = "2027-01-17T11:00:00Z";
  const daily = "2027-01-14T23:00:00Z";
  function entry(limit: number, used: number, resetAt: string | null): Balance {
    return { limit, used, remaining: limit - used, resetAt };
  }
  function state(
    day: Balance | null,
    month: Balance | null,
    lifetime: Balance | null = null,
  ): QuotaState {
    const periods = [day, month, lifetime].filter((b): b is Balance => !!b);
    const closest = periods.reduce((a, b) =>
      a.remaining < b.remaining ? a : b,
    );
    return {
      enabled: true,
      configured: true,
      day,
      month,
      lifetime,
      remaining: closest.remaining,
      warning: periods.some((b) => b.used * 5 >= b.limit * 4),
      resetAt: closest.resetAt,
    };
  }
  return {
    version: quotaVersion,
    plan: free ? "free" : "premium",
    chat: state(
      entry(free ? 3 : 30, exhaust ? (free ? 3 : 30) : 1, daily),
      entry(free ? 30 : 300, free ? 8 : 98, expiry),
    ),
    analysis: state(null, entry(free ? 2 : 30, free ? 1 : 24, expiry)),
    transcribe: free
      ? state(null, null, entry(1, 1, null))
      : state(entry(10, 2, daily), entry(30, 8, expiry)),
  };
}
