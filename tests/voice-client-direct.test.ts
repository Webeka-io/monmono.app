import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as flush } from "node:timers/promises";
import { beginCall, type CallEvent } from "../lib/vocal/client";
import { voiceInput } from "../lib/vocal/input";
import { utterance } from "../lib/vocal/utterance";

const speech = new Float32Array(320).fill(0.1);
const quiet = new Float32Array(320);

test("La capture coupe à 15 s, ignore le bruit bref et oublie le préambule avant reprise", async () => {
  const recorder = utterance();
  for (let i = 0; i < 2000; i++)
    assert.equal(recorder.push(i % 50 === 0 ? speech : quiet), undefined);
  for (let i = 0; i < 50; i++) recorder.push(speech);
  recorder.reset();
  for (let i = 0; i < 749; i++) assert.equal(recorder.push(speech), undefined);
  const clip = recorder.push(speech)!;
  assert.equal(clip.type, "audio/wav");
  assert.equal(clip.size, 480044);
  const view = new DataView(await clip.arrayBuffer());
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint16(22, true), 1);
});

function live(t: TestContext, result: Record<string, unknown>) {
  const calls: Awaited<ReturnType<typeof voiceInput>>[] = [];
  const events: CallEvent[] = [];
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false });
  const track = Object.assign(new EventTarget(), {
    enabled: true,
    stopped: false,
    stop() {
      this.stopped = true;
    },
  });
  const session = crypto.randomUUID();
  const student = crypto.randomUUID();
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  const node = { connect() {}, disconnect() {} };
  let epoch = 0;
  let closed = false;
  const port = {
    postMessage(n: number) {
      epoch = n;
    },
    onmessage: (e: { data: { epoch: number; frame: Float32Array } }) => {
      assert.fail("Trame inattendue " + e.data.epoch);
    },
    close() {
      closed = true;
    },
  };
  class AudioWorkletNode {
    port = port;
    disconnect() {}
  }
  for (const [name, value] of Object.entries({
    window,
    document,
    AudioWorkletNode,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const audio = Object.assign(new EventTarget(), {
    state: "running",
    createMediaStreamSource: () => node,
    createAnalyser: () => node,
  }) as unknown as AudioContext;
  let approve!: (ok: boolean) => void;
  const connected = new Promise<boolean>((resolve) => {
    approve = resolve;
  });
  let sent!: () => void;
  const request = new Promise<void>((resolve) => {
    sent = resolve;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.equal(url, "/api/voice/turn");
      const req = new Request("https://example.test" + url, options);
      assert.equal(req.headers.get("x-student"), student);
      assert.equal(req.cache, "no-store");
      assert.equal(req.redirect, "error");
      const parsed = await voiceInput(req);
      assert.equal(parsed.id, session);
      assert.equal(parsed.target.mode, "debrief");
      assert.deepEqual(parsed.history, []);
      calls.push(parsed);
      sent();
      return Response.json(result);
    },
  );
  const controls = beginCall(
    {
      mock: false,
      stream,
      userId: student,
      id: session,
      seconds: 120,
      mode: "debrief",
      direct: { audio, target: { mode: "debrief" }, confirm: () => connected },
    },
    (e) => events.push(e),
  );
  t.after(() => controls.end());
  function say(token = epoch) {
    for (let i = 0; i < 80; i++)
      port.onmessage({
        data: { epoch: token, frame: i < 38 ? speech : quiet },
      });
  }
  return {
    calls,
    events,
    approve,
    request,
    track,
    controls,
    window,
    say,
    closed: () => closed,
    epoch: () => epoch,
  };
}

test("Aucun envoi avant confirmation ou en mode muet, coupure immédiate en cas de conduite", async (t) => {
  const c = live(t, {
    user: "Je suis au volant",
    answer: "Arrête-toi.",
    audio: "",
    stop: true,
  });
  c.say();
  assert.equal(c.epoch(), 0);
  c.approve(true);
  await flush();
  const epoch = c.epoch();
  assert.ok(epoch > 0);
  c.controls.mute(true);
  assert.equal(c.track.enabled, false);
  c.say();
  c.controls.mute(false);
  c.say(epoch);
  assert.ok(c.epoch() > epoch);
  assert.equal(
    c.events.some((e) => e.type === "state" && e.state === "thinking"),
    false,
  );
  c.say();
  c.say();
  await c.request;
  await flush();
  assert.ok(c.events.some((e) => e.type === "stop"));
  assert.equal(
    c.events.some((e) => e.type === "turn" && e.turn.role === "user"),
    false,
  );
  assert.ok(c.track.stopped && c.closed());
  assert.equal(c.calls.length, 1);
  assert.ok(c.calls[0].audio);
  c.say();
  assert.equal(c.calls.length, 1);
});

test("Le retrait annule la capture avant l'envoi du tour", async (t) => {
  const c = live(t, {});
  c.approve(true);
  await flush();
  c.say();
  c.window.dispatchEvent(new Event("paco-vocal-revoke"));
  await flush();
  assert.ok(c.track.stopped && c.closed());
  assert.equal(c.calls.length, 0);
});

test("Une panne de synthèse conserve le texte de l'élève pour la relecture", async (t) => {
  const c = live(t, { user: "Je voulais anticiper.", answer: "", audio: "" });
  c.approve(true);
  await flush();
  c.say();
  await c.request;
  await flush();
  assert.ok(
    c.events.some(
      (e) =>
        e.type === "turn" &&
        e.turn.role === "user" &&
        e.turn.text === "Je voulais anticiper.",
    ),
  );
  assert.ok(c.events.some((e) => e.type === "unavailable"));
  assert.ok(c.track.stopped && c.closed());
});

test("La demande de fin laisse la relecture ouverte et ne rejoint pas le bilan", async (t) => {
  const c = live(t, {
    user: "J'ai fini",
    answer: "Tu peux relire ton bilan.",
    audio: "",
    finish: true,
  });
  c.approve(true);
  await flush();
  c.say();
  await c.request;
  await flush();
  assert.ok(c.events.some((e) => e.type === "finished"));
  assert.equal(
    c.events.some(
      (e) => e.type === "stop" || (e.type === "turn" && e.turn.role === "user"),
    ),
    false,
  );
  assert.ok(c.track.stopped && c.closed());
});

test("Le navigateur retire le droit au micro en cours d’appel, aucun tour ne part ensuite", async (t) => {
  const c = live(t, {});
  c.approve(true);
  await flush();
  c.say();
  c.track.dispatchEvent(new Event("ended"));
  c.say();
  await flush();
  assert.ok(c.track.stopped && c.closed());
  assert.equal(c.calls.length, 0);
  assert.ok(c.events.some((e) => e.type === "state" && e.state === "lost"));
});
