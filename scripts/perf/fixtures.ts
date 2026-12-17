import { randomUUID } from "node:crypto";
import { request, type Page } from "@playwright/test";
import { admin } from "../../e2e/helpers";
import { emptyLesson } from "../../lib/coach";
import { emptyData, today } from "../../lib/model";
import { reconcile } from "../../lib/journal/facts";
import { utterance } from "../../lib/vocal/utterance";

const day = 86_400_000;
const count = 40;

function check(result: { error: unknown }, operation: string) {
  // Les erreurs des fournisseurs peuvent contenir des données du compte.
  if (result.error) throw Error("Échec du jeu de données local · " + operation);
}

async function history(
  db: ReturnType<typeof admin>,
  user_id: string,
  now: number,
) {
  const grant = randomUUID();
  check(
    await db.from("entitlements").insert({
      user_id,
      stripe_mode: "test",
      offer_code: "premium_1m",
      status: "active",
      customer_id: "cus_" + grant,
      subscription_id: "sub_" + grant,
      invoice_id: "in_" + grant,
      paid_from: new Date(now - day).toISOString(),
      paid_until: new Date(now + day * 28).toISOString(),
      billing_anchor: new Date(now - day).toISOString(),
    }),
    "offre Premium",
  );
  check(
    await db.from("exercise_attempts").insert(
      Array.from({ length: 1200 }, (_, i) => ({
        id: randomUUID(),
        user_id,
        exercise_id: "cycliste",
        version: 1,
        correct: i % 2 === 0,
        choice: i % 2 === 0 ? 1 : 0,
        created_at: new Date(now - (i + 1) * 3_600_000).toISOString(),
      })),
    ),
    "tentatives",
  );
  check(
    await db.from("conversations").insert({ id: user_id, user_id }),
    "conversation",
  );
  // Des récits rétrospectifs après consentement. On passe par les mêmes
  // contraintes de provenance et de révision que l'application.
  const turns = Array.from({ length: count }, (_, i) => {
    const date = today(new Date(now - (count - i) * day));
    return {
      date,
      user_id,
      conversation_id: user_id,
      id: randomUUID(),
      created_at: new Date(Date.now() + i).toISOString(),
      revision: 1,
      status: "complete",
    };
  });
  const messages = turns.flatMap(({ date, ...turn }) => [
    {
      ...turn,
      role: "user",
      content: "Le " + date + ", j’ai réussi un créneau sans aide.",
    },
    {
      ...turn,
      role: "assistant",
      content: "Décris tes repères à ton moniteur.",
    },
  ]);
  check(await db.from("messages").insert(messages), "historique du fil");
  for (const [i, turn] of turns.entries()) {
    const days = reconcile([], { ...turn, text: messages[2 * i].content });
    if (days.length !== 1 || days[0].date !== turn.date)
      throw Error("Date de bilan inattendue");
    const result = await db.rpc("paco_journal", {
      p_action: "process",
      p_user: user_id,
      p_input: { epoch: i + 1, turn: turn.id, put: days, remove: [] },
    });
    if (!result.data) throw Error("Échec de préparation du bilan " + i);
  }
}

/** Appel unique hors chronomètre. Deux comptes neufs, supprimés en finally. */
export async function prepare(baseURL: string) {
  if (
    !/^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(baseURL) ||
    process.env.VERCEL
  )
    throw Error("Serveur local requis.");
  const db = admin(); // vérifie SUPABASE_ENV et l'URL exacte du service local
  const created = new Set<string>();
  const now = Date.now();
  async function dispose() {
    for (const id of created) {
      check(
        await db.auth.admin.deleteUser(id),
        "suppression du compte synthétique",
      );
      created.delete(id);
    }
  }
  async function account(heavy: boolean) {
    const email = randomUUID() + "@example.test";
    const password = randomUUID();
    const result = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (!result.data.user)
      throw Error("Création du compte synthétique impossible.");
    const user_id = result.data.user.id;
    created.add(user_id);
    const data = emptyData();
    Object.assign(data.profile, {
      ready: true,
      stage: "learning",
      gearbox: "manual",
      ai: true,
      analytics: false,
      name: heavy ? "Camille" : "Alex",
    });
    if (heavy)
      data.lessons = Array.from({ length: count }, (_, i) => ({
        ...emptyLesson(randomUUID(), today(new Date(now - (count - i) * day))),
        minutes: 60,
        success: "J’ai réussi un créneau sans aide.",
      }));
    check(await db.from("profiles").insert({ user_id, data }), "profil");
    const consent = await db.rpc("paco_journal", {
      p_action: "settings",
      p_user: user_id,
      p_input: { journal: true, written_only: false },
    });
    if (!consent.data) throw Error("Activation du journal impossible.");
    if (heavy) await history(db, user_id, now);
    const session = await request.newContext({ baseURL });
    try {
      const login = await session.post("/auth/session", {
        headers: { origin: new URL(baseURL).origin },
        data: { mode: "login", email, password, next: "/app" },
        maxRedirects: 0,
      });
      if (!login.ok()) throw Error("Login local HTTP " + login.status());
      return await session.storageState();
    } finally {
      await session.dispose();
    }
  }
  try {
    return { fresh: await account(false), heavy: await account(true), dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}

export const mockAnswer = "Revois le créneau avec ton moniteur.";

/**
 * Doubles limités au navigateur. Les GET réels restent chronométrés et le cache
 * HTTP reste actif (page.route le désactiverait). Aucun débit de quota.
 */
export async function mockPaco(page: Page) {
  await page.exposeFunction("perfWav", async () => {
    const clip = utterance();
    const tone = new Float32Array(320).fill(0.02);
    const silence = new Float32Array(320);
    for (let i = 0; i < 61; i++) clip.push(tone);
    for (let i = 0; i < 38; i++) clip.push(silence);
    return Buffer.from(await clip.push(silence)!.arrayBuffer()).toString(
      "base64",
    );
  });
  await page.addInitScript((answer) => {
    const native = window.fetch.bind(window);
    let voiceId: string | null = null;
    window.fetch = async (input, init) => {
      const url = new URL(
        input instanceof Request ? input.url : input,
        location.href,
      );
      if (
        url.origin !== location.origin ||
        !["/api/chat", "/api/quotas", "/api/voice/listen"].includes(
          url.pathname,
        )
      )
        return native(input, init);
      if (!["localhost", "127.0.0.1"].includes(url.hostname))
        throw Error("Double Paco limité au serveur local");
      const req = new Request(input, init);
      if (req.method === "GET") {
        const response = await native(req);
        if (!response.ok) return response;
        const data = await response.json();
        if (url.pathname === "/api/chat")
          // Old and current builds can be measured in the same paired run.
          return Response.json({
            ...data,
            configured: true,
            voiceId,
            voices: {},
          });
        if (data.chat) data.chat.configured = true;
        return Response.json(data);
      }
      const payload = await req.json();
      if (url.pathname === "/api/chat") {
        voiceId = payload.id;
        await new Promise((resolve) => setTimeout(resolve, 120));
        return new Response(
          JSON.stringify({ delta: answer }) +
            '\n{"done":true,"voice":"available"}\n',
          {
            headers: { "content-type": "application/x-ndjson" },
          },
        );
      }
      if (
        url.pathname !== "/api/voice/listen" ||
        !voiceId ||
        payload.id !== voiceId
      )
        throw Error("Écoute inattendue");
      await new Promise((resolve) => setTimeout(resolve, 80));
      const mock = window as Window &
        typeof globalThis & { perfWav(): Promise<string> };
      const wav = Uint8Array.from(atob(await mock.perfWav()), (c) =>
        c.charCodeAt(0),
      );
      return new Response(wav, { headers: { "content-type": "audio/wav" } });
    };
  }, mockAnswer);
}
