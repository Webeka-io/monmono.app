import { readFileSync, writeFileSync } from "node:fs";

// Retain only monotonic intervals corresponding to this benchmark. Never copy
// application logs, request headers, paths with parameters or account fields.
const [input, log, out] = process.argv.slice(2);
if (!out)
  throw Error(
    "node scripts/perf/server.mjs mesures.jsonl serveur.log sortie.jsonl",
  );
const calls = new Map();
for (const line of readFileSync(log, "utf8").split("\n")) {
  if (!line.startsWith("MM_PERF ")) continue;
  const { id, step, status, start, end } = JSON.parse(line.slice(8));
  if (
    !/^[a-f0-9-]{36}$/.test(id) ||
    !/^[a-z-]+$/.test(step) ||
    ![start, end, status].every(Number.isFinite) ||
    end < start
  )
    throw Error("Trace incorrecte");
  if (!calls.has(id)) calls.set(id, []);
  calls.get(id).push({ step, start, end, status });
}
let found = 0;
const seenRoutes = new Set();
const rows = readFileSync(input, "utf8")
  .trim()
  .split("\n")
  .map((line) => {
    const { traces, ...record } = JSON.parse(line);
    const server = [];
    for (const [id, route] of Object.entries(traces ?? {})) {
      const steps = calls.get(id);
      if (!steps) continue;
      steps.sort((a, b) => a.start - b.start);
      const base = steps[0].start;
      const intervals = steps.map(({ step, start, end, status }) => ({
        step,
        at: +(start - base).toFixed(2),
        ms: +(end - start).toFixed(2),
        status,
      }));
      const firstObserved = !seenRoutes.has(route);
      seenRoutes.add(route);
      server.push({ route, firstObserved, intervals });
      found++;
    }
    return JSON.stringify({ ...record, server });
  });
if (!found && rows.some((line) => JSON.parse(line).scenario === "home"))
  throw Error("Vérifier le serveur et MM_PERF");
writeFileSync(out, rows.join("\n") + "\n");
console.log(rows.length, "mesures,", found, "requêtes corrélées");
