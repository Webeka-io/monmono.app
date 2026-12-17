import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setImmediate as flush } from "node:timers/promises";
import agent from "../config/paco-vocal-v1.json";
import { voiceId } from "../worker/engine";
import { transcript, type CallTurn } from "../lib/vocal/turns";
import {
  beginCall,
  prepareMicrophone,
  type CallEvent,
} from "../lib/vocal/client";
import { opening, simulation } from "../lib/vocal/mock";
import { voiceGuard } from "../lib/vocal/guard";

test("Agent privé, aucune voix secondaire, aucun outil ou surcoût de concurrence", () => {
  const { conversation_config: c, platform_settings: p } = agent;
  assert.equal(c.tts.voice_id, voiceId);
  assert.deepEqual(c.tts.supported_voices, []);
  assert.equal(c.agent.language, "fr");
  assert.equal(c.agent.disable_first_message_interruptions, false);
  assert.equal(c.agent.prompt.tool_ids.length, 0);
  assert.match(c.agent.prompt.prompt, /stationné en sécurité/);
  assert.match(c.agent.prompt.prompt, /fiche officielle/);
  assert.equal(p.privacy.record_voice, false);
  assert.equal(p.privacy.zero_retention_mode, true);
  assert.equal(p.auth.enable_auth, true);
  assert.equal(p.call_limits.bursting_enabled, false);
  assert.equal(
    p.overrides.conversation_config_override.conversation.max_duration_seconds,
    false,
  );
});

test("Même une configuration factice complète ne doit pas obtenir de jeton", () => {
  execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import=tsx",
      "-e",
      `
    const assert=require("node:assert/strict");
    let calls=0;
    global.fetch=async()=>{calls++;throw Error()};
    const {conversationToken}=require("./lib/vocal/eleven.ts");
    (async()=>{
      for(const mode of ["mock","off","test","live"]){
        process.env.PACO_VOICE_MODE=mode;
        await assert.rejects(conversationToken(),/VOICE_CLOSED/);
      }
      assert.equal(calls,0);
    })().catch(()=>process.exitCode=1)
  `,
    ],
    {
      env: {
        NODE_ENV: "test",
        PACO_VOICE_ELEVENLABS_KEY: "test-only-fake-not-a-real-key",
        PACO_VOICE_AGENT_ID: "agent_test1234",
        PACO_VOICE_AGENT_VERSION: "version_test1234",
        PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
      },
    },
  );
});

test("Une réponse interrompue est corrigée sur place sans doublon ni réordonnancement", () => {
  const events: CallTurn[] = [];
  const lines = transcript((t) => events.push(t));
  const one = {
    role: "agent",
    message: "Phrase complète",
    response_id: "one",
    event_id: 1,
  } as const;
  lines.message(one);
  lines.message({ ...one, event_id: 2 });
  lines.interrupt();
  lines.message({ message: "Je corrige", role: "user", event_id: 1 });
  lines.message({ message: "Merci", role: "agent", event_id: 3 });
  lines.correction({
    event_id: 2,
    original_agent_response: one.message,
    corrected_agent_response: "Phrase",
  });
  lines.message(one);
  assert.equal(events.length, 5);
  assert.equal(events[1].interrupted, true);
  assert.deepEqual(
    [...new Map(events.map((t) => [t.id, t.text])).values()],
    ["Phrase", "Je corrige", "Merci"],
  );
});

function browser(t: TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false });
  const track = Object.assign(new EventTarget(), {
    enabled: true,
    readyState: "live",
    stop() {
      this.readyState = "ended";
    },
  });
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  const calls: string[] = [];
  const mediaDevices = {
    getUserMedia: async () => {
      calls.push("micro");
      return stream;
    },
  };
  const location = { hostname: "127.0.0.1" };
  for (const [name, value] of Object.entries({
    window,
    document,
    location,
    navigator: { mediaDevices },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "/api/voice/session");
    assert.equal(init.cache, "no-store");
    const { action, text } = JSON.parse(String(init.body));
    calls.push(action);
    return Response.json({ guard: voiceGuard(text) });
  });
  const events: CallEvent[] = [];
  const start = (seconds = 120) =>
    beginCall(
      {
        id: "test",
        mode: "debrief",
        userId: "test",
        stream,
        mock: true,
        seconds,
      },
      (e) => events.push(e),
    );
  return {
    window,
    document,
    mediaDevices,
    events,
    track,
    calls,
    start,
    location,
    tick: (ms: number) => t.mock.timers.tick(ms),
  };
}

test("Aucune capture spontanée, refus, et autorisation reçue après annulation", async (t) => {
  const b = browser(t),
    c = new AbortController();
  assert.deepEqual(b.calls, []);
  const pending = prepareMicrophone(c.signal);
  c.abort();
  await assert.rejects(pending, /MIC_CANCELLED/);
  assert.equal(b.track.readyState, "ended");
  t.mock.method(b.mediaDevices, "getUserMedia", async () => {
    throw Error("NotAllowedError");
  });
  await assert.rejects(
    prepareMicrophone(new AbortController().signal),
    /NotAllowedError/,
  );
  assert.deepEqual(b.calls, ["micro"]);
});

test("Interruption, parole simulée, silence, bruit, micro coupé et retour au texte", async (t) => {
  const b = browser(t);
  const session = b.start();
  b.tick(250);
  assert.deepEqual(b.events[1], { type: "connected" });
  session.interrupt();
  assert.ok(b.events.some((e) => e.type === "turn" && e.turn.interrupted));
  session.mute(true);
  assert.equal(b.track.enabled, false);
  session.input("Parole ignorée");
  assert.deepEqual(b.calls, []);
  session.mute(false);
  session.input("[silence]");
  session.input("[bruit]");
  assert.ok(
    b.events.some((e) => e.type === "turn" && e.turn.text.includes("répéter")),
  );
  session.input("Les giratoires");
  await flush();
  b.tick(300);
  assert.deepEqual(b.events.at(-1), { type: "volume", value: 0.65 });
  session.input("Je corrige, les contrôles");
  await flush();
  b.tick(300);
  assert.ok(
    b.events.some(
      (e) => e.type === "turn" && e.turn.text.includes("ta correction"),
    ),
  );
  assert.deepEqual(b.calls, ["guard", "guard"]);
  session.end();
  session.end();
  assert.equal(b.track.readyState, "ended");
  const count = b.events.length;
  b.tick(180000);
  b.window.dispatchEvent(new Event("offline"));
  assert.equal(b.events.length, count);
  assert.deepEqual(b.events.at(-1), { type: "state", state: "ended" });
});

for (const situation of [
  "retrait",
  "offline",
  "pagehide",
  "masqué",
  "expiration",
  "conduite",
  "origine",
]) {
  test("Fin des pistes et aucun redémarrage après " + situation, (t) => {
    const b = browser(t);
    if (situation === "origine") b.location.hostname = "www.monmono.app";
    const session = b.start(10);
    b.tick(250);
    if (situation === "retrait")
      b.window.dispatchEvent(new Event("paco-vocal-revoke"));
    else if (situation === "masqué") {
      b.document.hidden = true;
      b.document.dispatchEvent(new Event("visibilitychange"));
    } else if (situation === "expiration") b.tick(10000);
    else if (situation === "conduite") session.input("Je suis au volant");
    else b.window.dispatchEvent(new Event(situation));
    assert.equal(b.track.readyState, "ended");
    const count = b.events.length;
    b.tick(180000);
    session.input("retour");
    b.window.dispatchEvent(new Event("online"));
    assert.equal(b.events.length, count);
    assert.deepEqual(b.calls, []);
    assert.deepEqual(b.events.at(-1), {
      type: "state",
      state: ["offline", "origine"].includes(situation) ? "lost" : "ended",
    });
  });
}

test("Objectif réellement présent, correction sourcée à l’écran, trois questions au compte-gouttes", () => {
  assert.match(opening("debrief", { goal: "Anticiper" }), /Anticiper/);
  assert.doesNotMatch(opening("debrief", {}), /Anticiper/);
  const cards = [1, 2, 3].map((n) => ({
    question: "Question " + n,
    answer: "Fiche " + n,
    source: "exemple",
    url: "https://example.test/",
  }));
  const shown: string[] = [];
  const reply = simulation("exam", { cards }, (c) => shown.push(c.answer));
  assert.match(opening("exam", { cards }), /Question 1/);
  assert.equal(shown.length, 0);
  assert.match(reply("Première", null), /Question 2/);
  assert.match(reply("Deuxième", null), /Question 3/);
  assert.match(reply("Troisième", null), /terminées/);
  assert.deepEqual(shown, ["Fiche 1", "Fiche 2", "Fiche 3"]);
  const question = simulation("question", {}, (c) => shown.push(c.answer));
  assert.match(
    question("Et la règle ?", {
      text: "Texte officiel.",
      source: { id: "exemple", url: "https://example.test/" },
    }),
    /écran/,
  );
  assert.equal(shown.at(-1), "Texte officiel.");
});
