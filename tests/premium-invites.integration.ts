import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { premiumEvent, recordPremium } from "@/lib/billing/metrics";
import { admin } from "@/lib/server";
import { emptyData } from "@/lib/model";

process.loadEnvFile(".env.local");
test("Les statistiques Premium exigent le consentement courant et dédupliquent les relances", async (t) => {
  assert.equal(process.env.SUPABASE_ENV, "local");
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:54321");
  assert.ok(!process.env.VERCEL);
  const db = admin(),
    prev = process.env.PILOT_ANALYTICS;
  process.env.PILOT_ANALYTICS = "true";
  t.after(() => {
    if (prev === undefined) delete process.env.PILOT_ANALYTICS;
    else process.env.PILOT_ANALYTICS = prev;
  });
  const created = await db.auth.admin.createUser({
    email: randomUUID() + "@example.test",
    email_confirm: true,
  });
  assert.ifError(created.error);
  const user_id = created.data.user!.id;
  t.after(async () =>
    assert.ifError((await db.auth.admin.deleteUser(user_id)).error),
  );
  const data = emptyData();
  data.profile.ready = true;
  data.profile.analytics = false;
  assert.ifError(
    (await db.from("profiles").insert({ user_id, data, revision: 1 })).error,
  );
  async function list() {
    const { data, error } = await db
      .from("product_events")
      .select("event,ref")
      .eq("user_id", user_id);
    assert.ifError(error);
    return data!;
  }
  await recordPremium(user_id, "view", "home");
  assert.ifError(
    (
      await db
        .from("product_events")
        .insert(premiumEvent(user_id, "view", "home", "direct")!)
    ).error,
  );
  assert.deepEqual(await list(), []);
  data.profile.analytics = true;
  assert.ifError(
    (
      await db
        .from("profiles")
        .update({ data, revision: 2 })
        .eq("user_id", user_id)
    ).error,
  );
  const ref = "sub_" + randomUUID();
  for (let i = 0; i < 2; i++)
    await Promise.all([
      recordPremium(user_id, "view", "progress"),
      recordPremium(user_id, "click", "progress"),
      recordPremium(user_id, "checkout", "progress", ref),
      recordPremium(user_id, "activation", "progress", ref),
    ]);
  const metrics = await list();
  assert.deepEqual(metrics.map((x) => x.event).sort(), [
    "premium_activation_progress",
    "premium_checkout_progress",
    "premium_click_progress",
    "premium_view_progress",
  ]);
  assert.ok(!JSON.stringify(metrics).includes(ref));
  process.env.PILOT_ANALYTICS = "false";
  await recordPremium(user_id, "click", "exam");
  assert.equal((await list()).length, 4);
  process.env.PILOT_ANALYTICS = "true";
  data.profile.analytics = false;
  assert.ifError(
    (
      await db
        .from("profiles")
        .update({ data, revision: 3 })
        .eq("user_id", user_id)
    ).error,
  );
  await recordPremium(user_id, "click", "video");
  assert.ok(!(await list()).some((x) => x.event === "premium_click_video"));
});
