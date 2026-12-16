// Explicit --import for a separate, local E2E Next process. No application
// module imports this file. Fail closed even if an SDK switches transport.
import http from "node:http";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";

const simulation = "sk_test_MonMonoSimulation";
function local() {
  if (
    process.env.STRIPE_SECRET_KEY !== simulation ||
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    process.env.VERCEL
  )
    throw new Error("Simulation réservée au projet local et à la clé fictive.");
}
local();
const localHosts = ["localhost", "127.0.0.1", "::1", "[::1]"];
const request = http.request;
const secure = https.request;
function headers(input) {
  local();
  const h = new Headers(input);
  if (h.get("authorization") !== "Bearer " + simulation)
    throw new Error("Clé fictive obligatoire.");
  return {
    "content-type":
      h.get("content-type") || "application/x-www-form-urlencoded",
  };
}
function wrap(original) {
  return function (...args) {
    const first = args[0];
    const url =
      typeof first === "string" || first instanceof URL ? new URL(first) : null;
    const opts = url ? args[1] : first;
    const host = opts?.hostname ?? opts?.host ?? url?.hostname ?? "localhost";
    if (host === "api.stripe.com") {
      const path = opts?.path ?? url?.pathname + url?.search;
      if (!path?.startsWith("/v1/"))
        throw new Error("Route de simulation inconnue.");
      const callback = args.at(-1);
      return request(
        {
          host: "127.0.0.1",
          port: 3227,
          method: opts.method,
          path,
          headers: headers(opts.headers),
        },
        typeof callback === "function" ? callback : undefined,
      );
    }
    if (!localHosts.includes(host))
      throw new Error("Réseau externe désactivé pendant la simulation.");
    return original.apply(this, args);
  };
}
http.request = wrap(request);
https.request = wrap(secure);
syncBuiltinESMExports();
const network = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "api.stripe.com") {
    if (!url.pathname.startsWith("/v1/"))
      throw new Error("Route de simulation inconnue.");
    const req = new Request(input, init);
    return network("http://127.0.0.1:3227" + url.pathname + url.search, {
      method: req.method,
      headers: headers(req.headers),
      body: req.body ? await req.arrayBuffer() : undefined,
      redirect: "error",
      signal: req.signal,
    });
  }
  if (!localHosts.includes(url.hostname))
    throw new Error("Réseau externe désactivé pendant la simulation.");
  return network(input, init);
};
