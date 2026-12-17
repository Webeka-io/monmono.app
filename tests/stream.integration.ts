import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { reserveUsage } from "@/lib/access";
import { replyStream } from "@/lib/ai/stream";

test(
  "Une panne avant la première phrase libère le crédit, une annulation après livraison le consomme",
  { timeout: 20_000 },
  async (t) => {
    process.loadEnvFile(".env.local");
    const url = "http://127.0.0.1:54321";
    const key = process.env.SUPABASE_SECRET_KEY;
    if (
      process.env.VERCEL ||
      process.env.SUPABASE_ENV !== "local" ||
      process.env.NEXT_PUBLIC_SUPABASE_URL !== url ||
      !key
    ) {
      throw new Error("Ce test exige Supabase local.");
    }
    const db = createClient<Database>(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    process.env.PACO_V2_FREE_CHAT_DAY = "1";
    process.env.PACO_RATE_PER_MINUTE = "10";

    async function student() {
      const { data, error } = await db.auth.admin.createUser({
        email: randomUUID() + "@example.test",
        email_confirm: true,
      });
      assert.ifError(error);
      const id = data.user!.id;
      t.after(async () =>
        assert.ifError((await db.auth.admin.deleteUser(id)).error),
      );
      return id;
    }
    async function reservations(userId: string) {
      const { data, error } = await db
        .from("quotas")
        .select("success,units")
        .eq("user_id", userId)
        .eq("feature", "chat")
        .order("created_at");
      assert.ifError(error);
      return data!;
    }

    const id = await student();
    const reserve = () => reserveUsage(id, "free", "chat");
    const history: string[] = [];
    const callbacks = {
      signal: new AbortController().signal,
      automatic: false,
      async complete(text: string) {
        history.push(text);
      },
      async interrupted() {
        history.push("interrupted");
      },
    };

    // The provider fails with an incomplete sentence still in the filter.
    const failed = replyStream({
      ...callbacks,
      usage: await reserve(),
      source: (async function* () {
        yield "Un fragment";
        throw new Error("provider_failure");
      })(),
    });
    const failure = JSON.parse(await new Response(failed).text());
    assert.ok(failure.error);
    assert.deepEqual(history, ["interrupted"]);
    assert.deepEqual(await reservations(id), [{ success: false, units: 0 }]);

    const usage = await reserve();
    const stopped = Promise.withResolvers<void>();
    const interrupted = Promise.withResolvers<void>();
    const sentence = "Décris ton dernier créneau. ";
    const reader = replyStream({
      ...callbacks,
      usage,
      source: (async function* () {
        yield sentence;
        await stopped.promise;
        throw new Error("provider_cancelled");
      })(),
      stop: () => stopped.resolve(),
      async interrupted() {
        await callbacks.interrupted();
        interrupted.resolve();
      },
    }).getReader();

    // A pending reservation also blocks a second request. Check the actual
    // database flag on the first read, while the provider cannot finish.
    const first = await reader.read();
    assert.equal(first.done, false);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(first.value)), {
      delta: sentence,
    });
    const flags = async () =>
      (await reservations(id)).map((row) => row.success);
    assert.deepEqual(await flags(), [false, true]);
    await reader.cancel();
    await Promise.all([stopped.promise, interrupted.promise]);
    assert.deepEqual(history, ["interrupted", "interrupted"]);
    assert.deepEqual(await flags(), [false, true]);
    await usage.release();
    assert.deepEqual(await flags(), [false, true]);
    await assert.rejects(reserve(), { status: 429 });

    // A normal completion may add token metrics to the same charged row.
    const other = await student();
    const full = await reserveUsage(other, "free", "chat");
    const completed = replyStream({
      ...callbacks,
      usage: full,
      source: (async function* () {
        yield sentence;
        yield "Que voyais-tu ?";
      })(),
      async complete(text) {
        await callbacks.complete(text);
        await full.recordChatUnits(42);
      },
    });
    const lines = (await new Response(completed).text()).trim().split("\n");
    assert.deepEqual(JSON.parse(lines.at(-1)!), { done: true });
    assert.equal(history.at(-1), sentence + "Que voyais-tu ?");
    assert.deepEqual(await reservations(other), [{ success: true, units: 42 }]);
  },
);
