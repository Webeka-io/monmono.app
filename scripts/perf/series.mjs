import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Keep timeouts and all following observations. An aborted first pass can
// leave an empty or partially filled HTTP cache. Do not compare it as warm.
export function combine(parts) {
  const all = [];
  let offset = 0;
  let label;
  for (const part of parts) {
    const key = (row) =>
      [row.environment, row.profile, row.account, row.run, row.scenario].join(
        "/",
      );
    const incomplete = new Set(
      part.filter((r) => r.cache === "cold" && r.failed).map(key),
    );
    let last = 0;
    for (const row of part) {
      label ??= row.label;
      if (row.label !== label || !Number.isSafeInteger(row.run) || row.run < 1)
        throw Error("Étiquettes ou numéros de passage incompatibles");
      last = Math.max(last, row.run);
      all.push({
        ...row,
        run: row.run + offset,
        ...(row.cache === "warm" && !row.failed && incomplete.has(key(row))
          ? { failed: "cache-unconfirmed" }
          : {}),
      });
    }
    offset += last;
  }
  return all;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [out, ...files] = process.argv.slice(2);
  if (!files.length)
    throw Error(
      "node scripts/perf/series.mjs sortie.jsonl série1.jsonl [série2.jsonl]",
    );
  const rows = combine(
    files.map((file) =>
      readFileSync(file, "utf8")
        .trim()
        .split(/\r?\n/)
        .map((s) => JSON.parse(s)),
    ),
  );
  writeFileSync(out, rows.map((r) => JSON.stringify(r)).join("\n") + "\n", {
    flag: "wx",
  });
}
