// Local benchmarks only. Correlation is per HTTP request, never per account.
// No URL (even a path may contain an ID), headers, payload or error is logged.
export const perfHeader = "x-mm-perf";

export function localPerf() {
  return (
    process.env.MM_PERF === "1" &&
    process.env.SUPABASE_ENV === "local" &&
    !process.env.VERCEL
  );
}

const steps = new Map([
  ["/auth/v1/user", "session"],
  ["/auth/v1/token", "refresh"],
  ["/rest/v1/profiles", "profile"],
  ["/rest/v1/entitlements", "rights"],
  ["/rest/v1/billing_requests", "billing"],
  ["/rest/v1/exercise_attempts", "history"],
  ["/rest/v1/practice_attempts", "practice"],
  ["/rest/v1/paco_days", "days"],
  ["/rest/v1/paco_preferences", "preferences"],
  ["/rest/v1/messages", "messages"],
  ["/rest/v1/conversations", "conversation"],
  ["/rest/v1/rpc/paco_journal", "journal"],
  ["/rest/v1/rpc/quota_v2", "quota"],
  ["/rest/v1/rpc/finish_quota_v2", "quota-finish"],
]);

// Fetch resolves at response headers. Include transport errors as status 0,
// leaving response bodies and error handling entirely up to Supabase.
export function timedFetch(
  id: string,
  send: typeof fetch,
  proxy = false,
): typeof fetch {
  return async (input, init) => {
    const path = new URL(input instanceof Request ? input.url : input).pathname;
    const stage = steps.get(path) ?? "other";
    const step = proxy ? "proxy-" + stage : stage;
    const start = performance.now();
    let status = 0;
    try {
      const response = await send(input, init);
      status = response.status;
      return response;
    } finally {
      const end = performance.now();
      console.log(
        "MM_PERF " + JSON.stringify({ id, step, start, end, status }),
      );
    }
  };
}
