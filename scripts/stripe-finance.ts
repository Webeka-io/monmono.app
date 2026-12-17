import { billingConfig } from "@/lib/billing/policy";
import { reconcilePage } from "@/lib/billing/finance";
import { parseArgs } from "node:util";

async function run() {
  const { values } = parseArgs({
    options: {
      sync: { type: "boolean" },
      cursor: { type: "string" },
      pages: { type: "string" },
      "allow-live-read": { type: "boolean" },
    },
  });
  const config = billingConfig();
  if (
    !config?.account ||
    (config.mode === "live" && !values["allow-live-read"])
  )
    throw Error();
  const max = Number(values.pages ?? 1);
  if (!Number.isSafeInteger(max) || max < 1 || max > 500) throw Error();
  const action = values.sync ? "sync" : "dry-run";
  let cursor = values.cursor;
  for (let page = 1; page <= max; page++) {
    const summary = await reconcilePage(action, cursor, config);
    console.log(
      JSON.stringify({ mode: config.mode, action, page, ...summary }),
    );
    if (summary.alerts || summary.pending) process.exitCode = 2;
    if (!summary.next) return;
    cursor = summary.next;
  }
}
run().catch(() => {
  console.error(
    "Rapprochement interrompu. Vérifier le mode, le compte et les accès. Reprendre au dernier curseur confirmé.",
  );
  process.exitCode = 1;
});
