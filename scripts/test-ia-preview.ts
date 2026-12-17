/**
 * Recette destructive uniquement pour le compte synthétique créé ici.
 * Aucune relance, aucun contenu dans les journaux. Voir docs/preview-v2.md.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { request, type APIResponse } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../lib/database.types";
import { emptyData } from "../lib/model";
import { analysisOutput } from "../lib/ai/schema";
import { previewTarget, previewFingerprint } from "../lib/ai/preview";
import type { OralView } from "../lib/v2/oral";

class Failure extends Error {}
function check(ok: unknown, code: string): asserts ok {
  if (!ok) throw new Failure(code);
}
const tasks = ["chat", "analysis", "transcribe", "oral"] as const;
type Task = (typeof tasks)[number];
const feature = process.env.PACO_TEST_FEATURE;
const selected: readonly Task[] = feature
  ? tasks.filter((t) => t === feature)
  : tasks;
const maxCalls = selected.reduce<number>(
  (sum, t) => sum + (t === "chat" || t === "oral" ? 2 : 1),
  0,
);
const done = new Set<Task>();
const issue = z.enum([
  "configuration",
  "identity",
  "budget",
  "policy",
  "model",
  "rate_limit",
  "timeout",
  "invalid_output",
  "provider",
  "database",
]);
function reason(error: unknown) {
  return error instanceof Failure ? error.message : "transport_ou_schema";
}
async function checked(response: APIResponse, task?: Task) {
  if (!response.ok()) {
    const body = await response.json().catch(() => null);
    throw new Failure(
      issue.safeParse(body?.code).data ?? "HTTP_" + response.status(),
    );
  }
  if (task) {
    check(response.headers()["x-paco-task"] === task, "preuve_absente");
    check(
      response.headers()["x-paco-model"] === model(task),
      "modele_inattendu",
    );
  }
  return response;
}
function model(task: Task) {
  return task === "transcribe"
    ? "openai/gpt-transcribe"
    : "openai/gpt-4.1-mini";
}
async function testService(task: Task, fn: () => Promise<void>) {
  if (!selected.includes(task)) return;
  const start = Date.now();
  let state = "fonctionnel · coût et routage à rapprocher";
  try {
    await fn();
  } catch (e) {
    state = "bloqué · " + reason(e);
    process.exitCode = 1;
  }
  done.add(task);
  console.log(
    task,
    state,
    Date.now() - start + " ms",
    state.startsWith("fonctionnel") ? model(task) : "",
  );
}
async function run() {
  const {
    PACO_PREVIEW_URL: url = "",
    PACO_PREVIEW_DEPLOYMENT_ID: id = "",
    SUPABASE_PREVIEW_PROJECT_REF: ref = "",
    PACO_TEST_SUPABASE_SECRET_KEY: key,
    VERCEL_AUTOMATION_BYPASS_SECRET: bypass,
  } = process.env;
  check(
    previewTarget(url, id) &&
      process.env.SUPABASE_ENV === "preview" &&
      (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "preview"),
    "cible_refusee",
  );
  const cents = process.env.PACO_TEST_MAX_CENTS ?? "";
  check(
    key &&
      maxCalls > 0 &&
      process.env.PACO_TEST_MAX_CALLS === String(maxCalls) &&
      /^[1-9]\d{0,2}$/.test(cents) &&
      process.env.PACO_TEST_APPROVED === "yes",
    "autorisation_test_manquante",
  );
  const http = await request.newContext({
    baseURL: url,
    timeout: 55000,
    extraHTTPHeaders: {
      origin: url,
      ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
    },
  });
  try {
    const fingerprint = previewFingerprint(ref);
    const marker = await (
      await checked(
        await http.get("/api/ai/preview", {
          maxRedirects: 0,
          headers: { "x-paco-deployment": id },
        }),
      )
    ).json();
    check(
      marker.environment === "preview" &&
        marker.id === id &&
        fingerprint &&
        marker.ref === fingerprint,
      "projet_non_isole",
    );
    check(
      Number.isSafeInteger(marker.cap) &&
        marker.cap > 0 &&
        marker.cap <= Number(cents) * 10000 &&
        selected.every((task) => marker.gateway?.[task] === true),
      "autorisation_test_manquante",
    );
    const admin = createClient<Database>(
      "https://" + ref + ".supabase.co",
      key,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: {
          fetch: (input, init) =>
            fetch(input, {
              ...init,
              redirect: "error",
              signal: AbortSignal.timeout(15000),
            }),
        },
      },
    );
    const email = "recette-" + randomUUID() + "@example.test",
      password = "Paco2!" + randomUUID();
    const {
      data: { user },
    } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    check(user && user.email === email, "creation_pilote");
    const userId = user.id;
    try {
      check(
        !(
          await admin
            .from("entitlements")
            .insert({ user_id: userId, pilot: true })
        ).error,
        "offre",
      );
      const headers = { "x-student": userId };
      const get = (path: string) =>
        http
          .get(path, { maxRedirects: 0, headers })
          .then((r) => checked(r))
          .then((r) => r.json());
      const post = (path: string, data: object) =>
        http.post(path, { data, maxRedirects: 0, maxRetries: 0, headers });
      await checked(
        await post("/auth/session", {
          mode: "login",
          next: "/app",
          email,
          password,
        }),
      );
      const initial = await get("/api/export");
      check(
        initial.userId === userId &&
          initial.entitlements?.[0]?.pilot === true &&
          initial.profiles?.length === 0,
        "identite",
      );
      const data = emptyData();
      Object.assign(data.profile, {
        ready: true,
        gearbox: "manual",
        stage: "learning",
        ai: true,
      });
      const save = async (revision: number) =>
        (
          await (
            await checked(await post("/api/student", { data, revision }))
          ).json()
        ).revision;
      const revision = await save(0);
      check(revision === 1, "consentement");
      const status = await get("/api/ai/status");
      check(status.consent === true, "consentement");
      const enabled = (task: Task) => {
        check(status[task].allowed, "offre");
        check(status[task].enabled, "quota");
        check(status[task].configured, "configuration");
      };
      let calls = 0;
      function spend() {
        check(++calls <= maxCalls, "budget");
      }
      const story =
        "J’ai réussi mon créneau, mais au giratoire je vois les voitures et j’hésite.";
      const query = (text: string) => ({
        id: randomUUID(),
        conversationId: userId,
        text,
      });
      const analyze = () => ({
        userId,
        lessonId: randomUUID(),
        requestId: randomUUID(),
        text: story,
      });
      const voice = (buffer: Buffer) =>
        http.post("/api/transcribe", {
          headers: { ...headers, "x-paco-request": randomUUID() },
          maxRedirects: 0,
          maxRetries: 0,
          multipart: {
            audio: { name: "lucas.webm", mimeType: "audio/webm", buffer },
          },
        });
      const finished = async () => {
        const exported = await get("/api/export");
        const profile = exported.profiles[0];
        check(
          profile.revision === revision &&
            profile.data.lessons.length === 0 &&
            !profile.data.draft,
          "ecriture_prematuree",
        );
        return exported;
      };
      await testService("chat", async () => {
        enabled("chat");
        for (const text of [
          "Je stresse quand j’arrive au giratoire. Comment en parler à mon moniteur en précisant le lieu de mon hésitation ?",
          "Rappelle-moi dans quelle situation précise je disais ressentir du stress et ce que je pourrais dire au moniteur.",
        ]) {
          const input = query(text);
          spend();
          const res = await checked(await post("/api/chat", input), "chat");
          check(
            res.headers()["content-type"]?.includes("ndjson"),
            "flux_absent",
          );
          const events = (await res.text())
            .trim()
            .split("\n")
            .map((line) => JSON.parse(line));
          check(
            events.at(-1)?.done === true &&
              events.filter((e) => e.done).length === 1 &&
              !events.some((e) => e.error),
            issue.safeParse(events.at(-1)?.code).data ?? "flux_interrompu",
          );
          const reply = events.map((e) => e.delta ?? "").join("");
          check(
            reply.length > 28 &&
              /\b(tu|ton|ta|te|tes|vous)\b/i.test(reply) &&
              /giratoire|rond.point/i.test(reply),
            "contexte",
          );
          const history = await get("/api/chat");
          const pair = z
            .array(
              z.object({
                id: z.string(),
                role: z.string(),
                status: z.string(),
                content: z.string(),
              }),
            )
            .parse(history.messages)
            .filter((m) => m.id === input.id);
          // The history stores the complete byte-for-byte stream, including
          // final whitespace emitted at a sentence boundary.
          check(pair.length === 2, "persistance_nombre");
          check(
            pair.every((m) => m.status === "complete"),
            "persistance_statut",
          );
          check(
            pair.some((m) => m.role === "user" && m.content === text),
            "persistance_question",
          );
          check(
            pair.some((m) => m.role === "assistant" && m.content === reply),
            "persistance_reponse",
          );
        }
      });
      await testService("analysis", async () => {
        enabled("analysis");
        spend();
        const res = await checked(
          await post("/api/analysis", analyze()),
          "analysis",
        );
        const a = analysisOutput.parse(await res.json());
        check(
          a.successes.some(
            (s) =>
              s.skill === "manoeuvres" &&
              story.includes(s.text) &&
              /créneau/i.test(s.text),
          ) &&
            a.difficulties.some(
              (d) =>
                d.skill === "giratoires" &&
                story.includes(d.text) &&
                /hésite/i.test(d.text),
            ),
          "provenance",
        );
        await finished();
      });
      await testService("transcribe", async () => {
        enabled("transcribe");
        const invalid = await voice(Buffer.from("synthetic-invalid"));
        check(
          invalid.status() === 400 && !invalid.headers()["x-paco-task"],
          "audio_invalide",
        );
        spend();
        const audio = readFileSync(
          new URL("./fixtures/lucas.webm", import.meta.url),
        );
        try {
          const transcript = await (
            await checked(await voice(audio), "transcribe")
          ).json();
          check(
            /giratoire/i.test(transcript.text) &&
              /voiture/i.test(transcript.text),
            "transcription",
          );
          const snapshot = await finished();
          check(
            !JSON.stringify(snapshot).includes(transcript.text),
            "texte_conserve",
          );
        } finally {
          audio.fill(0);
        }
      });
      const oral = (data: object) => post("/api/oral", data);
      const piece = (s: OralView) => ({
        id: s.id,
        step: s.step,
        revision: s.revision,
      });
      async function series() {
        const next = async (payload: object): Promise<OralView> =>
          (await (await checked(await oral(payload))).json()).session;
        let s = await next({
          action: "start",
          mode: "revision",
          id: randomUUID(),
          selection: "series",
          numero: "01",
        });
        check(s.step === "verification" && !s.correction, "corrige_anticipe");
        s = await next({ ...piece(s), action: "answer", kind: "mental" });
        check(s.correction?.needsRating && !s.correction.verdict, "geste_note");
        s = await next({ ...piece(s), action: "rate", rating: "known" });
        s = await next({ ...piece(s), action: "next" });
        check(s.step === "securite" && !s.correction, "etape");
        return s;
      }
      const answer = (s: OralView, answer: string) => ({
        ...piece(s),
        action: "answer",
        kind: "ai",
        answer,
      });
      await testService("oral", async () => {
        enabled("oral");
        for (const positive of [true, false]) {
          const s = await series();
          const text = positive
            ? "Le coffre chargé relève les phares et risque d’éblouir les autres conducteurs."
            : "Le coffre chargé ne risque pas d’éblouir les autres conducteurs.";
          spend();
          const res = await checked(await oral(answer(s, text)), "oral");
          const { session }: { session: OralView } = await res.json();
          const c = session.correction;
          check(
            c &&
              (positive
                ? c.verdict === "correct" &&
                  c.recognized.length > 0 &&
                  c.missing.length === 0
                : c.verdict !== "correct" &&
                  !c.recognized.length &&
                  c.missing.length > 0),
            "criteres",
          );
          check(
            !JSON.stringify(await finished()).includes(text),
            "reponse_conservee",
          );
        }
      });
      data.profile.ai = false;
      check(
        (await save(revision)) === revision + 1 &&
          !(await get("/api/ai/status")).consent,
        "retrait",
      );
      const session = await series();
      const before = await get("/api/export");
      for (const send of [
        () =>
          post(
            "/api/chat",
            query("Comment parler de mon hésitation au moniteur ?"),
          ),
        () => post("/api/analysis", analyze()),
        () => voice(Buffer.from("retrait")),
        () => oral(answer(session, "Le coffre est chargé.")),
      ]) {
        const denied = await send();
        check(
          denied.status() === 403 && !denied.headers()["x-paco-task"],
          "refus_non_respecte",
        );
      }
      const after = await get("/api/export");
      check(
        JSON.stringify(before.quotas) === JSON.stringify(after.quotas),
        "quota_apres_retrait",
      );
      console.log(
        "Retrait validé sur quatre routes. Appels demandés au maximum",
        calls,
      );
    } finally {
      check(
        !(await admin.auth.admin.deleteUser(userId)).error,
        "nettoyage_pilote",
      );
    }
  } finally {
    await http.dispose();
  }
}
run().catch((error) => {
  const code = reason(error);
  for (const task of selected)
    if (!done.has(task)) console.log(task, "bloqué", code);
  console.error("Recette interrompue", code);
  process.exitCode = 1;
});
