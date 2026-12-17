// La requête est interceptée avant tout accès réseau. Les deux trames
// synthétiques ne constituent ni un échantillon de voix ni un test d’écoute.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { withUsageBudget } from "../lib/ai/costs";
import { synthesize } from "../lib/vocal/synthesis";

async function simulate() {
  const text = "Compare ces gestes au calme avec ton moniteur.";
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0]);
  const audio = Buffer.concat([frame, frame]).toString("base64");
  const userId = randomUUID();
  const replyBudget = { monthly: 100000, daily: null };
  const synth = () => {
    const operation = randomUUID();
    return withUsageBudget(
      {
        id: operation,
        session: operation,
        userId,
        plan: "pilot",
        tier: "pilot",
        feature: "voice",
        replyBudget,
      },
      () => synthesize(text, AbortSignal.timeout(10000), async () => {}),
    );
  };
  const id = randomUUID();
  let requests = 0;
  let reserved = 0;
  let settled = 0;
  let failure: unknown;
  const outcomes: string[] = [];
  globalThis.fetch = async (input, init) => {
    try {
      const payload = String(init?.body);
      const data = JSON.parse(payload);
      if (
        String(input) ===
        process.env.NEXT_PUBLIC_SUPABASE_URL +
          "/rest/v1/rpc/paco_gateway_action"
      ) {
        const { p_action: action, p_input: args } = data;
        assert.ok(!payload.includes(text));
        if (action === "reserve") {
          reserved++;
          assert.equal(args.operation, args.session);
          assert.deepEqual(args.replyBudget, replyBudget);
          assert.equal(args.characters, text.length);
          assert.equal(args.step, "speech");
          assert.equal(args.bucket, "voice");
          assert.equal(args.attempt, 1);
          if (reserved === 3) return Response.json({ ok: false });
        } else if (action === "settle") settled++;
        else if (action === "result") outcomes.push(args.outcome);
        else assert.equal(action, "bind");
        return Response.json({ ok: true, id });
      }
      requests++;
      assert.equal(requests, reserved);
      assert.equal(
        String(input),
        "https://ai-gateway.vercel.sh/v4/ai/speech-model",
      );
      assert.ok(!payload.includes(userId));
      assert.equal(data.voice, "2obo5BDZJao0uNveDo1G");
      assert.equal(data.language, "fr");
      assert.equal(data.text, text);
      assert.equal(data.providerOptions.elevenlabs.enableLogging, false);
      assert.equal(
        new Headers(init?.headers).get("ai-model-id"),
        "elevenlabs/eleven-flash-v2.5",
      );
      if (requests === 2)
        return Response.json({ error: { message: "refus" } }, { status: 403 });
      return Response.json({
        audio,
        warnings: [],
        providerMetadata: {
          gateway: { generationId: "gen-simulation" },
          elevenlabs: { voiceId: data.voice, outputFormat: "mp3_44100_128" },
        },
      });
    } catch (error) {
      failure = error;
      throw error;
    }
  };
  try {
    assert.equal(requests, 0);
    assert.equal(await synth(), audio);
    await assert.rejects(synth());
    await assert.rejects(synth());
    assert.equal(requests, 2);
    assert.equal(reserved, 3);
    assert.equal(settled, 2);
    assert.deepEqual(outcomes, ["accepted", "rejected"]);
  } finally {
    if (failure) throw failure;
  }
}
void simulate();
