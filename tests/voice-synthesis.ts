// Exerce les versions installées des deux SDK avec des transports HTTP et
// Supabase simulés. Aucun accès réseau, ni audio d'un élève ou d'un fournisseur.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { withUsageBudget } from "../lib/ai/costs";
import { synthesizeReply, validReplyAudio } from "../lib/vocal/reply-synthesis";
import {
  replyCharacters,
  normalizeReply,
  replyModel,
} from "../lib/vocal/reply-policy";

async function simulate() {
  const text =
    "  E\u0301coute l’avis de ton moniteur. " + "é".repeat(265) + "  ";
  const characters = replyCharacters(text);
  assert.ok(characters > 240 && characters <= 300);
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0]);
  const audio = Buffer.concat(Array(140).fill(frame));
  assert.equal(validReplyAudio(audio), true);
  assert.equal(validReplyAudio(audio.subarray(0, -1)), false);
  assert.equal(validReplyAudio(frame), false);
  assert.equal(validReplyAudio(Buffer.concat(Array(2300).fill(frame))), false);
  assert.equal(validReplyAudio(Buffer.alloc(1000001)), false);
  const userId = randomUUID();
  const key = "simulated-elevenlabs-private-value";
  let requests = 0;
  let dispatched = 0;
  const settlements: string[] = [];
  const outcomes: string[] = [];
  let failure: unknown;
  let simulation = "ok";
  let stop = new AbortController();
  let reservation = randomUUID();
  const synth = (mode: string) => {
    simulation = mode;
    stop = new AbortController();
    const operation = randomUUID();
    reservation = randomUUID();
    return withUsageBudget(
      {
        id: operation,
        session: operation,
        userId,
        plan: "pilot",
        tier: "pilot",
        feature: "voice",
        replyBudget: { monthly: 100000, daily: null },
        replyReservation: reservation,
      },
      () =>
        synthesizeReply(
          text,
          AbortSignal.any([AbortSignal.timeout(10000), stop.signal]),
          async () => {
            if (mode === "revoked") throw Error("revoked");
          },
        ),
    );
  };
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
        assert.ok(!payload.includes(key));
        assert.equal(args.id, reservation);
        if (action === "reply_dispatch") {
          if (simulation === "used") return Response.json({ ok: false });
          dispatched++;
          assert.equal(args.operation, args.session);
          assert.equal(args.characters, characters);
          assert.equal(args.model, replyModel);
          assert.equal(args.step, "speech");
          assert.equal(args.bucket, "voice");
          assert.equal(args.attempt, 1);
        } else if (action === "settle") settlements.push(args.technical);
        else if (action === "reply_cancel")
          return Response.json({ ok: simulation === "revoked" });
        else if (action === "result") outcomes.push(args.outcome);
        else assert.equal(action, "bind");
        return Response.json({ ok: true, id: reservation });
      }
      requests++;
      assert.equal(requests, dispatched);
      assert.equal(
        String(input),
        "https://ai-gateway.vercel.sh/v4/ai/speech-model",
      );
      assert.ok(!payload.includes(userId));
      assert.equal(data.voice, "2obo5BDZJao0uNveDo1G");
      assert.equal(data.language, "fr");
      assert.equal(data.text, normalizeReply(text));
      assert.equal(data.outputFormat, "mp3_44100_128");
      assert.deepEqual(data.providerOptions.gateway.only, ["elevenlabs"]);
      assert.equal(data.providerOptions.gateway.models, undefined);
      assert.equal(data.providerOptions.elevenlabs.enableLogging, false);
      assert.equal(
        data.providerOptions.elevenlabs.applyTextNormalization,
        "off",
      );
      assert.equal(new Headers(init?.headers).get("ai-model-id"), replyModel);
      const byok = process.env.PACO_REPLY_FUNDING === "elevenlabs";
      assert.deepEqual(
        data.providerOptions.gateway.byok,
        byok ? { elevenlabs: [{ apiKey: key }] } : undefined,
      );
      assert.ok(!JSON.stringify([...new Headers(init?.headers)]).includes(key));
      if (simulation === "missingVoice")
        return Response.json(
          {
            error: {
              message: "A voice with voice_id was not found. (voice_not_found)",
            },
          },
          { status: 404 },
        );
      if (simulation === "refused" || simulation === "timeout")
        return Response.json(
          { error: { message: "refus" } },
          { status: simulation === "timeout" ? 504 : 403 },
        );
      if (simulation === "aborted") {
        stop.abort();
        return Promise.reject(stop.signal.reason);
      }
      if (simulation === "disconnected")
        return Promise.reject(new Error("ECONNRESET"));
      return Response.json({
        audio: (simulation === "broken" ? frame : audio).toString("base64"),
        warnings: [],
        usage: byok ? undefined : { inputCharacters: characters },
        providerMetadata: {
          gateway: {
            generationId: "gen-simulation",
            ...(byok &&
              simulation !== "missingEvidence" && {
                routing: {
                  finalProvider: "elevenlabs",
                  resolvedModelId: replyModel,
                  modelAttempts: [
                    {
                      success: true,
                      providerAttempts: [
                        {
                          provider: "elevenlabs",
                          success: true,
                          credentialType:
                            simulation === "system" ? "system" : "byok",
                        },
                      ],
                    },
                  ],
                },
              }),
          },
          elevenlabs: {
            voiceId: simulation === "wrong" ? "other" : data.voice,
            modelId:
              simulation === "wrongModel" ? "eleven_v4_turbo" : "eleven_v4",
            ...(simulation === "mixedVoices" && {
              voiceSegments: [{ voiceId: data.voice }, { voiceId: "other" }],
            }),
            outputFormat: "mp3_44100_128",
          },
        },
      });
    } catch (error) {
      failure = error;
      throw error;
    }
  };
  try {
    assert.equal(requests, 0);
    assert.equal(await synth("ok"), audio.toString("base64"));
    for (const mode of [
      "missingVoice",
      "refused",
      "timeout",
      "disconnected",
      "wrong",
      "broken",
      "wrongModel",
      "mixedVoices",
      "aborted",
      "used",
      "revoked",
    ])
      await assert.rejects(synth(mode));
    assert.equal(requests, 10);
    assert.equal(dispatched, 10);
    assert.deepEqual(settlements, [
      "success",
      "failed",
      "failed",
      "failed",
      "failed",
      "success",
      "success",
      "success",
      "success",
      "aborted",
    ]);
    assert.deepEqual(outcomes, ["accepted", ...Array(9).fill("rejected")]);
    process.env.PACO_REPLY_FUNDING = "elevenlabs";
    await assert.rejects(synth("noKey"));
    assert.equal(requests, 10);
    process.env.ELEVENLABS_API_KEY = key;
    assert.equal(await synth("private"), audio.toString("base64"));
    await assert.rejects(synth("system"));
    await assert.rejects(synth("missingEvidence"));
    await assert.rejects(synth("missingVoice"));
    assert.equal(requests, 14);
    assert.equal(dispatched, 14);
    assert.deepEqual(outcomes.slice(10), [
      "accepted",
      "rejected",
      "rejected",
      "rejected",
    ]);
  } finally {
    if (failure) throw failure;
  }
}
void simulate();
