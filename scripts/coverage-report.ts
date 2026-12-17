import { inventoryCsv } from "../lib/library/coverage-inventory";
const stamp = process.argv[2] ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(stamp))
  throw Error("Date UTC attendue au format AAAA-MM-JJ");
process.stdout.write(inventoryCsv(new Date(stamp + "T00:00:00Z")));
