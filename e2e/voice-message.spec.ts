import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { emptyData } from "../lib/model";
import config from "../playwright.config";
import { studentBalances } from "../tests/student-balances";
import { admin } from "./helpers";

// Keep Chromium's native MediaRecorder, without accessing a real microphone.
test.use({
  launchOptions: {
    ...config.use?.launchOptions,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

for (const free of [true, false]) {
  test(
    free
      ? "Vocal à Paco, quota gratuit et réessai sans nouvelle dictée"
      : "Vocal à Paco, annulation, reprise, écoute locale et correction avant envoi",
    async ({ page, baseURL }) => {
      const origin = new URL(baseURL!).origin;
      if (!origin.startsWith("http://127.0.0.1:"))
        throw Error("Serveur local requis");
      const db = admin();
      const email = randomUUID() + "@example.test";
      const password = randomUUID();
      const { data: account, error } = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) throw error;
      const user_id = account.user.id;
      try {
        const data = emptyData();
        data.profile.ready = true;
        data.profile.ai = true;
        expect(
          (await db.from("profiles").insert({ user_id, data })).error,
        ).toBeNull();
        expect(
          (await db.from("entitlements").upsert({ user_id, pilot: !free }))
            .error,
        ).toBeNull();
        const transcript = "Comment préparer mon créneau ?";
        const answer = "Demande à ton moniteur de revoir les repères.";
        let uploads = 0;
        await page.route("**/api/quotas", (route) => {
          // Under the quota_v2 contract a free
          // account can try just one dictation, consumed on successful upload.
          const limits = studentBalances(free);
          if (free && uploads < 2) {
            limits.transcribe.remaining = 1;
            limits.transcribe.warning = false;
            limits.transcribe.lifetime = {
              limit: 1,
              remaining: 1,
              used: 0,
              resetAt: null,
            };
          }
          return route.fulfill({ json: { ...limits, replyAudio: false } });
        });
        const uploadIds: string[] = [];
        const questions: {
          id: string;
          text: string;
          conversationId: string;
        }[] = [];
        let failedTurn: (typeof questions)[number] | undefined;
        await page.route("**/api/transcribe", async (route) => {
          const request = route.request();
          if (request.method() === "GET")
            return route.fulfill({ json: { seconds: 90, bytes: 4_000_000 } });
          expect(request.headers()["x-student"]).toBe(user_id);
          const uploadId = request.headers()["x-paco-request"];
          expect(uploadId).toMatch(/^[a-f0-9-]{36}$/);
          uploadIds.push(uploadId);
          expect(request.headers()["content-type"]).toContain(
            "multipart/form-data",
          );
          expect(request.postData()).toContain('name="audio"');
          if (++uploads === 1)
            return route.fulfill({
              status: 503,
              json: { error: "Échec du test vocal." },
            });
          return route.fulfill({ json: { text: transcript } });
        });
        await page.route("**/api/chat", async (route) => {
          if (route.request().method() === "GET") {
            const messages = questions.flatMap(({ id, text }) => [
              { id, role: "user", status: "complete", content: text },
              { id, role: "assistant", status: "complete", content: answer },
            ]);
            return route.fulfill({
              json: { conversationId: user_id, configured: true, messages },
            });
          }
          const question = route.request().postDataJSON();
          if (!failedTurn) {
            failedTurn = question;
            return route.fulfill({
              status: 503,
              json: { error: "Échec du test de conversation." },
            });
          }
          questions.push(question);
          return route.fulfill({
            contentType: "application/x-ndjson",
            body: JSON.stringify({ delta: answer }) + '\n{"done":true}\n',
          });
        });
        const session = await page.request.post("/auth/session", {
          headers: { origin },
          data: { mode: "login", email, password, next: "/app/paco" },
        });
        expect(session.ok()).toBe(true);
        await page.goto("/app/paco");
        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        const start = button("Enregistrer un vocal");
        await expect(start).toBeVisible();
        await button("Infos de la conversation").click();
        const info = page.getByRole("dialog");
        await expect(info).toContainText(
          "Paco répond par écrit pour le moment.",
        );
        await expect(info).toContainText(
          "Tu peux toujours dicter tes messages.",
        );
        await expect(info).not.toContainText("première écoute");
        await button("Fermer").click();
        const preview = page.getByLabel("Écouter mon vocal", { exact: true });
        const replay = page.getByLabel("Réécouter mon vocal", { exact: true });
        const transcribe = button("Transcrire et relire avant l’envoi");
        const log = page.getByRole("log");
        async function record() {
          await start.click();
          await expect(page.getByRole("timer")).toContainText(/0:0[1-9]/);
          await button("Arrêter").click();
          await expect(preview).toBeVisible();
          await expect(
            page.locator("footer audio[data-vocal]"),
          ).toHaveAttribute("src", /^blob:/);
          await expect(
            page.getByRole("slider", { name: "Position du vocal" }).last(),
          ).toBeVisible();
        }

        const draft = page.getByRole("textbox", {
          name: "Message",
          exact: true,
        });
        await draft.fill("Ma question en cours");
        await start.click();
        await button("Annuler").click();
        await expect(draft).toHaveValue("Ma question en cours");
        await draft.clear();
        await record();
        expect(uploads).toBe(0);
        await transcribe.click();
        await expect(page.locator("main").getByRole("alert")).toContainText(
          "Échec du test vocal.",
        );
        await expect(preview).toBeVisible();
        expect(questions).toHaveLength(0);
        await transcribe.click();
        await expect(draft).toHaveValue(transcript);
        expect(failedTurn).toBeUndefined();
        await button("Envoyer à Paco").click();
        await expect(
          page.getByText("Échec du test de conversation."),
        ).toBeVisible();
        await button("Réessayer").click();
        await expect(log).toContainText(answer);
        await expect(log).toContainText(transcript);
        await expect(log.locator("audio[data-vocal]")).toHaveAttribute(
          "src",
          /^blob:/,
        );
        if (process.env.PACO_CHAT_SHOTS && !free)
          await page.screenshot({
            path: process.env.PACO_CHAT_SHOTS + "/paco-vocal.png",
          });
        await replay.click();
        await expect(button("Mettre en pause")).toBeVisible();
        await button("Mettre en pause").click();
        await expect(replay).toBeVisible();
        expect(questions).toEqual([
          {
            id: expect.any(String),
            conversationId: user_id,
            text: transcript,
            vocal: true,
          },
        ]);
        expect(questions[0]).toEqual(failedTurn);
        expect(uploads).toBe(2);
        expect(uploadIds[1]).toBe(uploadIds[0]);

        await page.reload();
        await expect(log).toContainText(transcript);
        await expect(log.locator("audio")).toHaveCount(0);
        if (free) {
          await button("Vocal indisponible").click();
          await expect(
            page.getByText("Ton essai unique a déjà été utilisé."),
          ).toBeVisible();
          await expect(start).toHaveCount(0);
          await expect(draft).toBeEditable();
          return;
        }
        await record();
        await transcribe.click();
        await expect(draft).toHaveValue(transcript);
        expect(questions).toHaveLength(1);
        const corrected = "Comment préparer ma marche arrière ?";
        await draft.fill(corrected);
        await button("Envoyer à Paco").click();
        await expect(log).toContainText(corrected);
        expect(questions.map((q) => q.text)).toEqual([transcript, corrected]);
        expect(uploads).toBe(3);
        expect(uploadIds[2]).not.toBe(uploadIds[0]);
      } finally {
        await db.auth.admin.deleteUser(user_id);
      }
    },
  );
}
