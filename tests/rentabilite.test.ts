import { test } from "node:test";
import assert from "node:assert/strict";
import { midnight, periods, parseFilters } from "../lib/profit/calendar";
import {
  commands,
  expenses,
  record,
  marketingHeader,
  marketingExpenses,
  type Entry,
  type Charge,
} from "../lib/profit/journal";
import { exportCSV } from "../lib/profit/export";
import { demo } from "./rentabilite-fixture";

const anchor = new Date("2026-12-03T23:15:00Z");
test("Rentabilité · minuits de Paris, périodes fermées et journée en cours", () => {
  for (const [date, hours] of [
    ["2026-03-29", 23],
    ["2026-10-25", 25],
  ] as const) {
    const range = periods({ span: "custom", from: date, to: date }, anchor);
    assert.equal(
      Date.parse(range.current.end) - Date.parse(range.current.start),
      hours * 3600000,
    );
    assert.equal(range.previous.end, range.current.start);
    assert.equal(range.days, 1);
  }
  const current = periods({ span: "month" }, anchor);
  assert.equal(current.to, "2026-12-04");
  assert.equal(current.days, 4);
  assert.equal(current.current.end, anchor.toISOString());
  assert.equal(current.previous.start, midnight("2026-11-27"));
  assert.equal(current.months.length, 6);
  assert.equal(periods({ span: "previous" }, anchor).days, 30);
  assert.equal(periods({ span: "30d" }, anchor).days, 30);
  assert.equal(periods({ span: "week" }, anchor).days, 7);
});
test("Rentabilité · filtres administrateur bornés et sans paramètres ambigus", () => {
  for (const query of [
    "span=month&span=week",
    "span=custom&from=2026-02-29",
    "offer=trial",
    "mode=live",
    "channel=nom@example.test",
    "span=custom&from=2026-02-01&to=2025-02-01",
    "span=custom&from=2026-02-01&to=2027-01-01",
    "span=custom&from=2020-02-01&to=2026-01-01",
  ]) {
    assert.throws(() =>
      periods(parseFilters(new URL("http://localhost/?" + query)), anchor),
    );
  }
});
test("Rentabilité · import CSV contrôlé, référence stable entre saisie et import", () => {
  const line = "2026-12-01;meta;PUB 22;EUR;TTC;120,00;100";
  const [row] = marketingExpenses(
    "\uFEFF" + marketingHeader + "\r\n" + line + "\r\n",
  );
  assert.equal(row.netCents, 10000);
  assert.equal(row.cents, 12000);
  assert.equal(
    record({ kind: "expense", details: row }).reference,
    record({ kind: "expense", details: { ...row, source: "pub  22" } })
      .reference,
  );
  for (const bad of [
    "",
    line + ";0",
    line.replace("PUB 22", "=2+2"),
    line.replace("EUR", "GBP"),
    line.replace("120,00", "1e3"),
    line.replace("120,00", "-21"),
    line.replace("120,00", "80,333"),
    line.replace("120,00", "60"),
    line.replace("TTC", "HT"),
    Array(201).fill(line).join("\n"),
  ]) {
    assert.throws(() => marketingExpenses(marketingHeader + "\n" + bad));
  }
  assert.throws(() =>
    commands.parse({
      kind: "expense",
      details: { ...row, includesVoice: true },
    }),
  );
});
const charge: Charge = {
  day: "2026-01-31",
  source: "Forfait",
  category: "studio",
  currency: "USD",
  basis: "HT",
  cents: 1000,
  netCents: null,
  months: 3,
  channel: null,
  includesVoice: true,
};
const start = midnight("2026-01-01"),
  end = midnight("2026-05-01");
test("Rentabilité · échéances du 31, cours USD datés, montant HT absent", () => {
  const entries: Entry[] = [
    { kind: "expense", details: charge },
    {
      kind: "rate",
      details: { day: "2026-02-01", source: "BCE", micros: 890000 },
    },
    {
      kind: "rate",
      details: { day: "2026-03-01", source: "BCE", micros: 900000 },
    },
  ];
  const rows = expenses(entries, [], start, end);
  assert.deepEqual(
    rows.map((x) => x.at),
    ["2026-01-31", "2026-02-28", "2026-03-31"].map(midnight),
  );
  assert.deepEqual(
    rows.map((x) => x.micros),
    [null, 8900000, 9000000],
  );
  assert.deepEqual(
    rows.map((x) => x.state),
    ["incomplete", "estimated", "estimated"],
  );
  assert.equal(
    expenses(
      [
        {
          kind: "expense",
          details: { ...charge, currency: "EUR", basis: "TTC" },
        },
      ],
      [],
      start,
      end,
    )[0].micros,
    null,
  );
});
test("Rentabilité · voix du Studio déjà couverte, coûts externes hors forfait et date de fin exclusive", () => {
  const rows = expenses(
    [{ kind: "expense", details: { ...charge, currency: "EUR" } }],
    ["2026-03-30", "2026-04-29", "2026-04-30", "2026-05-01"].map((day, i) => ({
      id: String(i),
      provider: "voice",
      rated: true,
      micros: "80000",
      at: new Date(midnight(day)),
    })),
    start,
    end,
  );
  assert.deepEqual(
    rows.slice(3).map((x) => x.covered),
    [true, true, false],
  );
  assert.equal(
    rows.reduce((sum, row) => sum + (row.covered ? 0 : row.micros!), 0),
    30080000,
  );
});
test("Rentabilité · chiffres de démonstration isolés, projection et CSV agrégé protégé", () => {
  const data = demo();
  assert.equal(data.mode, "test");
  assert.deepEqual(
    data.current.offers.map((o) => o.active),
    [21, 21, 20],
  );
  assert.equal(data.current.incomplete.length, 0);
  assert.ok(data.projection !== null);
  assert.ok(
    data.current.lines.some((x) => x.key === "refunds" && x.amount === 3000000),
  );
  assert.ok(
    data.current.lines.some((x) => x.key === "pilot" && x.amount === 32000),
  );
  assert.doesNotMatch(
    JSON.stringify(data),
    /example-account|example-free|example-credit/,
  );
  data.current.lines[0].source = '\t=HYPERLINK("x")';
  data.current.lines[0].amount = -1000001;
  const csv = exportCSV(data);
  assert.match(csv, /^\uFEFF"Environnement"/);
  assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'));
  assert.ok(csv.includes(";-1,000001;"));
  assert.equal(csv.trim().split("\r\n").length, 1 + data.current.lines.length);
  assert.doesNotMatch(csv, /example-account|example-free|example-credit/);
});
