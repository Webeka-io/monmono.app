// Test autonome. Seul un cluster créé dans un répertoire privé est accepté.
// Aucun paramètre de connexion fourni par l'environnement, aucun port TCP.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Retirer les paramètres avant le chargement du pilote.
for (const name of Object.keys(process.env)) {
  if (name.startsWith("PG") || name.endsWith("_URL")) delete process.env[name];
}
const { Client } = createRequire(import.meta.url)("pg");
const tests = dirname(fileURLToPath(import.meta.url));
const root = dirname(tests);
const packaged = join(tests, "history.json");
const history = join(root, "../migrations");
const sql = (...parts) => readFileSync(join(...parts), "utf8");
const files = (path) =>
  readdirSync(path)
    .filter((f) => f.endsWith(".sql"))
    .sort();
const names = files(join(root, "up"));
assert.equal(names.length, 5);
assert.deepEqual(files(join(root, "down")), names);
const up = names.map((f) => sql(root, "up", f));
const down = names.map((f) => sql(root, "down", f));
const bin = process.env.MONMONO_PG_BIN;
const base = mkdtempSync("/tmp/monmono-check-");
const active = join(base, "current");
const backup = join(base, "backup");
const restored = join(base, "restored");
const config = {
  host: base,
  port: 56123,
  user: "postgres",
  database: "postgres",
  ssl: false,
};
let cluster;
let db;
function command(program, ...args) {
  return execFileSync(bin ? resolve(bin, program) : program, args, {
    cwd: base,
    env: { PATH: process.env.PATH, LC_ALL: "C" },
    encoding: "utf8",
    timeout: 30000,
  });
}
async function start(dir) {
  command(
    "pg_ctl",
    "-D",
    dir,
    "-l",
    join(base, "server.log"),
    "-o",
    "-h '' -k " +
      base +
      " -p " +
      config.port +
      " -c unix_socket_permissions=0700",
    "-w",
    "start",
  );
  cluster = dir;
  db = new Client(config);
  await db.connect();
  const {
    rows: [info],
  } = await db.query(
    "select current_setting('data_directory') as dir, current_setting('listen_addresses') as hosts, inet_server_addr() as ip, current_setting('server_version') as version",
  );
  assert.equal(info.dir, dir);
  assert.equal(info.hosts, "");
  assert.equal(info.ip, null);
  assert.match(info.version, /^17\./);
  console.log("PostgreSQL", info.version, "sur socket privé, TCP désactivé");
}
async function stop() {
  if (!cluster) return;
  await db.end();
  command("pg_ctl", "-D", cluster, "-m", "fast", "-w", "stop");
  cluster = null;
}
async function tx(script, commit = false) {
  await db.query("begin");
  try {
    await db.query(script);
    await db.query(commit ? "commit" : "rollback");
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}
async function blocked(script, msg) {
  await assert.rejects(tx(script), (e) => e.message === msg || e.code === msg);
}
async function snapshot() {
  return (
    await db.query(`
    select
      (select jsonb_agg(q order by q.id) from public.quotas q) as quotas,
      (select jsonb_agg(o order by o.id) from billing_private.quota_operations o) as operations,
      (select jsonb_agg(l order by l.key) from studio.paco_limits l) as counters,
      (select jsonb_agg(c order by c.id) from paco_voice.credits c) as credits,
      (select jsonb_agg((to_jsonb(e)-'offer_code'-'billing_anchor'-'stripe_account') order by e.user_id)
         from public.entitlements e) as rights,
      (select jsonb_agg(md5(pg_get_functiondef(p.oid)) order by p.proname) from pg_proc p
        where p.pronamespace in ('billing_private'::regnamespace,'public'::regnamespace)
          and proname in ('quota_engine','quota_balance','anniversary','quota_v2','finish_quota_v2','paco_text_grant')) as functions`)
  ).rows[0];
}
async function catalog() {
  return (
    await db.query(`
    with scopes as (select oid from pg_namespace where nspname in
      ('public','billing_private','marketing_private','paco_voice','paco_finance','profit_private')),
    items as (
      select c.oid::regclass::text as name, c.relkind::text as kind, c.relrowsecurity::text as detail
        from pg_class c where relnamespace in (select oid from scopes)
      union all
      select attrelid::regclass::text||'.'||attname,'column',format_type(atttypid,atttypmod)||coalesce(attacl::text,'')
        from pg_attribute a join pg_class c on c.oid=a.attrelid
        where c.relnamespace in (select oid from scopes) and attnum>0 and not attisdropped
      union all
      select oid::regprocedure::text,'function',md5(pg_get_functiondef(oid)) from pg_proc
        where pronamespace in (select oid from scopes) and prokind='f'
      union all
      select conrelid::regclass::text||'.'||conname,'constraint',pg_get_constraintdef(oid) from pg_constraint
        where connamespace in (select oid from scopes)
      union all
      select table_name||'.'||grantee,'acl',privilege_type from information_schema.table_privileges
        where table_schema='public' and table_name='entitlements'
    ) select count(*) as n,md5(string_agg(row_to_json(i)::text,',' order by name,kind,detail)) as hash from items i`)
  ).rows[0];
}
async function prepare() {
  await db.query(sql(tests, "setup.sql"));
  const archive = existsSync(packaged) ? JSON.parse(sql(packaged)) : null;
  const source = (name) => (archive ? archive[name] : sql(history, name));
  const old = (archive ? Object.keys(archive).sort() : files(history)).filter(
    (name) => name < "20261217" && name.endsWith(".sql"),
  );
  assert.equal(old.length, 17);
  for (const name of old) await tx(source(name), true);
  // Reproduire seulement la partie quotas texte observée, avec ses deux corrections.
  let legacy = source("20261217000200_quotas.sql").split(
    "-- Pilots have a separate",
  )[0];
  legacy = legacy
    .replace(
      "  fingerprint text",
      "  text_usd_micros integer check(text_usd_micros between 1 and 50000),\n  fingerprint text",
    )
    .replace(
      "coalesce(rights.billing_anchor,",
      "coalesce((to_jsonb(rights)->>'billing_anchor')::timestamptz,",
    )
    .replace(
      "    if signup>=(args->>'trialStart')::timestamptz and signup<=stamp",
      `    -- Mirror trialUntil. An unconfirmed or anonymous account has no signup here.
    if signup is not null then
      signup=greatest(signup,(args->>'trialStart')::timestamptz);
    end if;
    if signup<=stamp`,
    );
  await tx(legacy, true);
  await tx(sql(tests, "seed.sql"), true);
}
async function check(stage) {
  const { rows } = await db.query(sql(root, "check-" + stage + ".sql"));
  assert.equal(rows.length, 1);
  const { operations, recorded_micros, grant_micros, ...flags } = rows[0];
  assert.deepEqual(
    [+operations, +recorded_micros, +grant_micros],
    [6, 15000, 23000],
  );
  for (const [k, v] of Object.entries(flags)) assert.equal(v, true, k);
  console.log(
    "OK",
    stage,
    Object.keys(flags).length,
    "contrôles et 3 agrégats",
  );
}
async function verify() {
  await check("after");
  for (const test of ["rls.sql", "behavior.sql", "finance.sql"]) {
    await tx(sql(tests, test));
    console.log("OK", test);
  }
}
async function gatewayScenario(replay) {
  const fixtures = join(root, "../gateway-tests");
  const dir = join(base, replay ? "copy" : "new");
  command(
    "initdb",
    "-D",
    dir,
    "-U",
    "postgres",
    "-A",
    "trust",
    "-E",
    "UTF8",
    "--no-locale",
  );
  await start(dir);
  const patches = files(history).filter((name) =>
    name.startsWith("20261217130"),
  );
  assert.equal(patches.length, 2);
  if (replay) {
    await prepare();
    for (const script of up) await tx(script, true);
    await check("after");
  } else {
    await db.query(sql(tests, "setup.sql"));
    const originals = files(history).filter((name) => name < patches[0]);
    assert.equal(originals.length, 22);
    for (const file of originals) await tx(sql(history, file), true);
  }
  console.log(
    replay
      ? "Reprise 17 + quotas historiques + 5 lots"
      : "Installation neuve, 22 migrations",
  );
  console.log(
    "Structure initiale",
    JSON.stringify((await db.query(sql(fixtures, "compare.sql"))).rows),
  );
  if (existsSync(join(fixtures, "seed.sql")))
    await db.query(sql(fixtures, "seed.sql"));
  const before = await snapshot();
  const prior = await catalog();
  for (const name of patches) {
    await blocked(sql(history, name) + "\nselect 1/0;", "22012");
    await tx(sql(history, name), true);
    console.log("Transaction annulée puis appliquée", name);
  }
  assert.deepEqual(await snapshot(), before);
  assert.notDeepEqual(await catalog(), prior);
  await blocked(sql(history, patches[0]), "gateway_legacy_rpc_drift");
  if (!process.argv.includes("--structure")) {
    db.on("notice", ({ message }) => {
      if (/^Lecture de 1003 tentatives en 2 pages, [0-9.]+ ms$/.test(message))
        console.log(message);
    });
    await db.query(sql(fixtures, "behavior.sql"));
    console.log("OK comportements, droits et historique");
    await db.query(sql(fixtures, "concurrency.sql"));
    const run = async (n) => {
      const client = new Client(config);
      await client.connect();
      try {
        return (
          await client.query(
            "select public.gateway_race_test($1::int) as result",
            [n],
          )
        ).rows[0].result;
      } finally {
        await client.end();
      }
    };
    const race = await Promise.all([run(1), run(2)]);
    assert.equal(race.filter((x) => x.ok === true).length, 1);
    assert.equal(race.filter((x) => !x.ok && x.reason === "limit").length, 1);
    console.log("OK concurrence, 1 seul départ sur 2");
  }
  await stop();
}

async function main() {
  if (process.argv.includes("--gateway")) {
    await gatewayScenario(false);
    await gatewayScenario(true);
    return;
  }
  assert.match(command("postgres", "--version"), /PostgreSQL\) 17\./);
  command(
    "initdb",
    "-D",
    active,
    "-U",
    "postgres",
    "-A",
    "trust",
    "-E",
    "UTF8",
    "--no-locale",
  );
  await start(active);
  await prepare();
  await check("before");
  const before = await snapshot();
  const schema = await catalog();
  assert.equal(before.operations.length, 6);
  assert.equal(before.functions.length, 6);
  await stop();
  cpSync(active, backup, { recursive: true });
  await start(active);
  const learner = "'00000000-0000-4000-8000-000000000001'";
  await blocked(up[1], "monmono_drift_billing_checkout");
  await blocked(
    "update public.entitlements set subscription_id='sub_fake' where user_id=" +
      learner +
      ";" +
      up[0],
    "monmono_keep_data",
  );
  await blocked(
    "create or replace function public.paco_text_grant(p_id uuid,p_max integer,p_cap integer) returns boolean language sql as $$select false$$;" +
      up[0],
    "monmono_drift_paco_text_grant",
  );
  const competing = new Client(config);
  await competing.connect();
  try {
    await competing.query(
      "begin; lock table public.entitlements in access share mode",
    );
    await blocked(up[0], "55P03");
  } finally {
    await competing.query("rollback");
    await competing.end();
  }
  console.log(
    "OK arrêt sur ordre incorrect, abonnement, dérive et verrou concurrent",
  );
  for (let i = 0; i < 5; i++) {
    if (i === 1)
      await blocked(
        "insert into paco_voice.credits(student,tier) values(" +
          learner +
          ",'pilot');" +
          up[1],
        "monmono_keep_data",
      );
    if (i === 1)
      await blocked(
        `
      insert into paco_voice.days(stamp) values(current_date);
      insert into paco_voice.calls(tier,stamp,simulated,created,seconds,held,base,rate,deadline,heartbeat)
        values('free',current_date,true,now(),12,12,0,1,now()+interval '12 seconds',now());
    ` + up[i],
        "monmono_keep_data",
      );
    if (i === 2)
      await blocked(
        `
      insert into marketing_private.choices(ref,choice,owner,issued_at,expires_at)
        values(repeat('a',64),'accepted',${learner},now(),now()+interval '1 day');
      insert into marketing_private.contexts(ref,owner,session_key,started_at,url,ua,fbp)
        values(repeat('a',64),${learner},repeat('b',64),now(),'/premium','test-local','fb.1.1234567890123.1234');
    ` + up[i],
        "monmono_keep_data",
      );
    const prior = await catalog();
    // Simuler une panne après la dernière instruction, avant le COMMIT.
    await blocked(up[i] + "\nselect 1/0;", "22012");
    assert.deepEqual(await catalog(), prior);
    await tx(up[i], true);
    assert.deepEqual(await snapshot(), before);
    console.log("OK transaction, panne simulée et préservation", names[i]);
  }
  const after = await catalog();
  await verify();
  await blocked(up[0], "monmono_rights_changed");
  await blocked(down[3], "monmono_reverse_order");
  const activity = [
    "update public.entitlements set offer_code='premium_1m' where user_id=" +
      learner +
      ";",
    "insert into paco_voice.credits(student,tier,since,until_at) values(" +
      learner +
      ",'pilot',now(),now()+interval '1 month');",
    "insert into billing_private.finance_sync values('test','acct_fake','cus_fake',repeat('a',64),repeat('b',64),0,null);",
    "insert into paco_finance.alerts values('test',current_date,'text',80,now());",
    "insert into profit_private.scenarios values('test'," +
      learner +
      ",'essai','{}',now());",
  ];
  for (let i = 4; i >= 0; i--) {
    await blocked(activity[i] + down[i], "monmono_keep_data");
    await tx(down[i], true);
    assert.deepEqual(await snapshot(), before);
    console.log("OK retour", names[i]);
  }
  assert.deepEqual(await catalog(), schema);
  await check("before");
  for (const script of up) await tx(script, true);
  assert.deepEqual(await catalog(), after);
  assert.deepEqual(await snapshot(), before);
  console.log("OK réapplication complète après retour");
  await stop();
  cpSync(backup, restored, { recursive: true });
  await start(restored);
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await catalog(), schema);
  await check("before");
  console.log("OK restauration à froid de la base fictive");
  for (const script of up) await tx(script, true);
  assert.deepEqual(await catalog(), after);
  await verify();
  assert.deepEqual(await snapshot(), before);
  console.log("OK reprise et tests sur copie restaurée");
}
try {
  await main();
} catch (e) {
  console.error(e.message, e.code ?? "", e.where ?? "", e.position ?? "");
  if (!e.code) console.error(e.stack);
  process.exitCode = 1;
} finally {
  await stop();
  rmSync(base, { recursive: true, force: true });
}
