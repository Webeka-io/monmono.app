import { StudioError, transaction } from "@/lib/studio/db";
import { billingScope } from "@/lib/billing/policy";
import {
  commands,
  expenses,
  record,
  marketingExpenses,
  type Command,
  type Entry,
} from "./journal";
import type { Scenario } from "./simulator";

export function scope() {
  const mode = billingScope();
  if (!mode)
    throw new StudioError(
      "L’environnement de facturation doit être vérifié.",
      503,
    );
  return mode;
}

export async function writeRecords(userId: string, input: Command) {
  const records =
    input.kind === "scenario"
      ? [input]
      : input.kind === "import"
        ? marketingExpenses(input.csv).map((details) =>
            record({ kind: "expense", details }),
          )
        : [record(input)];
  return transaction(
    async (db) =>
      (
        await db.query<{ inserted: number }>(
          "select profit_private.write_records($1,$2,$3::jsonb) as inserted",
          [userId, scope(), JSON.stringify(records)],
        )
      ).rows[0].inserted,
  );
}

export async function readRecords(userId: string, from: string, to: string) {
  return transaction(async (db) => {
    await db.query("set transaction read only");
    const { rows } = await db.query<{
      kind: string;
      title: string;
      details: unknown;
      recorded: Date;
    }>(
      "select kind,title,details,recorded from profit_private.read_records($1,$2) order by recorded desc",
      [userId, scope()],
    );
    const variants: { name: string; scenario: Scenario }[] = [];
    const journal: (Entry & { recorded: string })[] = [];
    for (const row of rows) {
      if (row.kind === "scenario") {
        const entry = commands.parse({
          kind: "scenario",
          reference: row.title,
          details: row.details,
        });
        if (entry.kind === "scenario")
          variants.push({ name: entry.reference, scenario: entry.details });
      } else {
        const entry = commands.parse({ kind: row.kind, details: row.details });
        if (entry.kind === "expense" || entry.kind === "rate")
          journal.push({ ...entry, recorded: row.recorded.toISOString() });
      }
    }
    // paco_render_jobs.cost repeats the TTS reservation. The primary key of
    // paco_costs already identifies a unique attempt, independently of views.
    const productions = await db.query(
      `select encode(sha256(convert_to(provider||'/'||request_key,'UTF8')),'hex') as id,
       created_at as at,provider, settled_at is not null and actual is not null as rated,
       case when details->>'gateway'='true' then details->>'status' end as gateway,
       case when details->>'gateway'='true' then
         case details->>'status' when 'estimated' then details->>'estimateUSD'
           when 'confirmed' then details->>'totalUSD'
           when 'byok' then details->>'totalUSD' end end as native,
       (round(1000000 * case
           when details->>'gateway'='true' and details->>'status'='cancelled' then 0
           when details->>'gateway'='true' and details->>'status'='reserved' then null
           when provider='voice' then coalesce(actual,case when settled_at is not null then reserved end)
           when details->>'gateway'='true' then null
           when actual=0 then 0 else nullif(estimate_usd,0) end))::text as micros
     from studio.paco_costs where created_at >= $1 and created_at < $2
       and (details->>'gateway' is distinct from 'true' or details->>'environment'=$3)`,
      [from, to, scope()],
    );
    return {
      variants,
      journal,
      expenses: expenses(journal, productions.rows, from, to),
    };
  });
}

export async function participation(userId: string, from: string, to: string) {
  return transaction(async (db) => {
    await db.query("set transaction read only");
    const { rows } = await db.query<{
      kind: string;
      account: string;
      at_time: Date;
    }>("select * from profit_private.participation($1,$2,$3)", [
      userId,
      from,
      to,
    ]);
    const pick = (kind: string) =>
      rows
        .filter((r) => r.kind === kind)
        .map((r) => ({ account: r.account, at: r.at_time.toISOString() }));
    return { activity: pick("activity"), registrations: pick("registration") };
  });
}
