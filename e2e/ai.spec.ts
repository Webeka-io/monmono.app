import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { studentBalances } from "../tests/student-balances";
import { inspectAudio } from "../lib/ai/audio";
import { emptyData, dataSchema, today } from "../lib/model";

test("Paco sans prestataire, relecture du suivi et préparation persistante", async ({
  page,
}) => {
  test.skip(
    !!process.env.AI_GATEWAY_API_KEY,
    "Cette vérification nécessite un environnement sans fournisseur.",
  );
  const db = admin();
  const email = "historique-" + randomUUID() + "@example.com";
  const password = randomUUID();
  const {
    data: { user },
  } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!user) throw new Error("Création de la fixture locale impossible.");
  const user_id = user.id;
  try {
    const data = emptyData();
    data.profile.ready = true;
    data.profile.ai = true;
    data.profile.gearbox = "manual";
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    ).toBeNull();
    expect(
      (await db.from("conversations").insert({ id: user_id, user_id })).error,
    ).toBeNull();
    const pair = {
      id: randomUUID(),
      user_id,
      conversation_id: user_id,
      status: "complete",
    };
    expect(
      (
        await db.from("messages").insert([
          {
            ...pair,
            role: "user",
            content: "Pourquoi les giratoires me stressent ?",
          },
          { ...pair, role: "assistant", content: "Réponse du test local" },
        ])
      ).error,
    ).toBeNull();
    const snapshot = async () => {
      const reply = await db
        .from("profiles")
        .select("data")
        .eq("user_id", user_id)
        .single();
      return dataSchema.parse(reply.data?.data);
    };
    await page.goto("/connexion?next=%2Fapp%2Fpaco");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page.getByText("Mode limité")).toBeVisible();
    await expect(page.getByText("Préparer ma question à l’écrit")).toHaveCount(
      0,
    );
    await expect(page.getByText("Réponse du test local")).toBeVisible();
    const chatPosts: unknown[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/chat") && r.method() === "POST")
        chatPosts.push(r.postDataJSON());
    });
    const composer = page.getByRole("textbox", {
      name: "Message",
      exact: true,
    });
    await composer.fill("Combien d’heures ai-je déclaré ?");
    await composer.press("Enter");
    await expect(page.getByText(/aucune durée dans ton suivi/)).toBeVisible();
    expect(chatPosts).toEqual([
      expect.objectContaining({
        localOnly: true,
        text: "Combien d’heures ai-je déclaré ?",
      }),
    ]);
    await page
      .getByRole("button", { name: "Ajouter à mon suivi" })
      .first()
      .click();
    await page
      .getByLabel("Ce que je veux retenir")
      .fill("J’appréhende le giratoire.");
    expect((await snapshot()).notes).toHaveLength(0);
    await page.getByRole("button", { name: "Confirmer l’ajout" }).click();
    await expect(
      page.getByText("Élément ajouté à", { exact: false }),
    ).toBeVisible();
    await page.goto("/app/paco#preparation");
    await page.reload();
    await expect(
      page.getByText(/Que voudrais-tu travailler avec ton moniteur/),
    ).toBeVisible();
    await expect(composer).toBeEditable();
    await expect(page.getByText("Réponse du test local")).toBeVisible();
    await page.goto("/app/preparation?fiche=1");
    await page.getByRole("button", { name: /préparé ma leçon/ }).click();
    await expect(page.getByText(/Préparation notée/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Préparation notée/)).toBeVisible();
    const result = await snapshot();
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]).toMatchObject({
      text: "J’appréhende le giratoire.",
      kind: "feeling",
      origin: "chat",
    });
    expect(result.prepared).toEqual(today());
    // Only the microphone and the transcription service are simulated. The
    // browser's MediaRecorder still produces an actual audio container.
    const balances = studentBalances(false);
    balances.analysis.configured = false;
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: balances }),
    );
    const limits = { seconds: 20, bytes: 4_000_000 };
    let sent = 0;
    await page.route("**/api/transcribe", async (route) => {
      const req = route.request();
      if (req.method() === "GET") return route.fulfill({ json: limits });
      expect(req.headers()["x-paco-request"]).toMatch(/^[a-f0-9-]{36}$/);
      const body = new Response(new Uint8Array(req.postDataBuffer()!), {
        headers: { "content-type": req.headers()["content-type"] },
      });
      const audio = (await body.formData()).get("audio");
      expect(audio).toBeInstanceOf(File);
      const inspected = await inspectAudio(audio as File, limits);
      expect(inspected.duration).toBeGreaterThan(0);
      sent++;
      return route.fulfill({ json: { text: "J’ai réussi à me garé." } });
    });
    await page.goto("/app/debrief");
    const record = page.getByRole("button", { name: "Enregistrer un vocal" });
    await expect(record).toBeVisible();
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Test", "NotAllowedError");
      };
    });
    await record.click();
    await expect(page.getByText(/Micro inaccessible/)).toBeVisible();
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext();
        const audio = context.createMediaStreamDestination();
        const tone = context.createOscillator();
        tone.connect(audio);
        tone.start();
        await context.resume();
        return audio.stream;
      };
    });
    await record.click();
    await expect(page.getByRole("timer")).toContainText(/[1-9]\d* s/);
    await page.getByRole("button", { name: "Arrêter", exact: true }).click();
    const playback = page.getByLabel("Écouter mon vocal");
    await expect(playback).toHaveAttribute("src", /^blob:/);
    const before = (await playback.getAttribute("src"))!;
    expect(sent).toBe(0);
    await page.getByRole("button", { name: "Transcrire avec OpenAI" }).click();
    await expect(page.getByLabel("Mon récit")).toHaveValue(
      "J’ai réussi à me garé.",
    );
    expect(sent).toBe(1);
    await expect(playback).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(
          async (url) =>
            fetch(url).then(
              () => false,
              () => true,
            ),
          before,
        ),
      )
      .toBe(true);
    expect((await snapshot()).lessons).toHaveLength(0);
    await page.getByLabel("Mon récit").fill("J’ai réussi à me garer.");
    await page.getByRole("button", { name: "Analyser ma leçon" }).click();
    await expect(page.getByText(/L’analyse IA est indisponible/)).toBeVisible();
    await expect(page.getByLabel("Ma réussite")).toHaveValue(
      "J’ai réussi à me garer.",
    );
    expect((await snapshot()).draft?.story).toBe("J’ai réussi à me garer.");

    // Simulate an interrupted request, then the last unit consumed on another
    // device. Neither an empty balance nor a retry must discard the draft.
    const ids: string[] = [];
    const interrupted = randomUUID();
    const text = "Comment mieux anticiper la sortie du giratoire ?";
    const limitsBefore = studentBalances(false);
    Object.assign(limitsBefore.chat, { warning: true, remaining: 1 });
    Object.assign(limitsBefore.chat.day!, { used: 29, remaining: 1 });
    const limitsAfter = studentBalances(false, true);
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: ids.length >= 2 ? limitsAfter : limitsBefore }),
    );
    await page.route("**/api/chat", (route) => {
      const req = route.request();
      if (req.method() === "GET")
        return route.fulfill({
          json: {
            configured: true,
            conversationId: user_id,
            messages: [
              {
                id: interrupted,
                role: "user",
                status: "complete",
                content: text,
              },
              {
                id: interrupted,
                role: "assistant",
                status: "interrupted",
                content: "",
              },
            ],
          },
        });
      const turn = req.postDataJSON();
      ids.push(turn.id);
      if (ids.length === 3) {
        expect(turn).toMatchObject({ localOnly: true, text, id: ids[0] });
        return route.fulfill({
          json: { answer: "Réponse locale après épuisement." },
        });
      }
      expect(turn.localOnly).toBeUndefined();
      if (ids.length === 1)
        return route.fulfill({
          status: 503,
          json: { error: "Incident de simulation." },
        });
      return route.fulfill({
        status: 429,
        json: {
          code: "quota",
          error: "Dernière question déjà utilisée.",
          balance: limitsAfter.chat,
        },
      });
    });
    await page.goto("/app/paco");
    await page
      .getByRole("button", { name: "Infos de la conversation" })
      .click();
    await expect(page.getByText(/au moins 80/)).toBeVisible();
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
    const draft = page.getByRole("textbox", {
      name: "Message",
      exact: true,
    });
    await page
      .getByRole("button", { name: "Préparer un nouvel envoi" })
      .click();
    await expect(draft).toHaveValue(text);
    await expect(page.getByText(/Un nouvel envoi utilisera/)).toBeVisible();
    expect(ids).toHaveLength(0);
    await page.getByRole("button", { name: "Envoyer à Paco" }).click();
    await expect(page.getByText("Incident de simulation.")).toBeVisible();
    await expect(draft).toHaveValue(text);
    await page.getByRole("button", { name: "Réessayer", exact: true }).click();
    await expect(
      page.getByText(/Limite de réponses IA atteinte/),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Infos de la conversation" })
      .click();
    await expect(
      page
        .getByRole("dialog")
        .locator("p[role=status]")
        .filter({ hasText: /Limite atteinte.*15 janvier 2027/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
    await expect(draft).toHaveValue(text);
    await expect(
      page.getByRole("button", { name: "Réessayer", exact: true }),
    ).toBeEnabled();
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[0]).not.toBe(interrupted);
    await page.getByRole("button", { name: "Réessayer", exact: true }).click();
    await expect(
      page.getByText("Réponse locale après épuisement."),
    ).toBeVisible();
    await expect(draft).toHaveValue("");
    expect(ids).toHaveLength(3);
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
