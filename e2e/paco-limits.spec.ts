import { dataSchema } from "../lib/model";
import { expect, test } from "@playwright/test";
import { studentBalances } from "../tests/student-balances";
import { admin, localOrigin, withStudent } from "./helpers";

test("Sans accord puis sans crédit de chat, un seul envoi volontaire alimente le bilan", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const db = admin();
    const row = await db
      .from("profiles")
      .select("data,revision")
      .eq("user_id", userId)
      .single();
    if (row.error) throw row.error;
    const profile = dataSchema.parse(row.data.data);
    profile.profile.ai = false;
    const headers = { "x-student": userId, origin: localOrigin };
    const revoke = await page.request.post("/api/student", {
      headers,
      data: { data: profile, revision: row.data.revision },
    });
    expect(revoke.ok()).toBe(true);
    const history = await (
      await page.request.get("/api/chat", { headers })
    ).json();
    expect(history.configured).toBe(false);
    const turns: unknown[] = [];
    const calls: string[] = [];
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: studentBalances(false, true) }),
    );
    await page.route("**/api/chat", (route) => {
      const req = route.request();
      if (req.method() === "GET")
        return route.fulfill({ json: { ...history, configured: true } });
      turns.push(req.postDataJSON());
      return route.continue();
    });
    await page.route("**/api/transcribe", (route) =>
      route.fulfill({ json: { seconds: 30, bytes: 4_000_000 } }),
    );
    page.on("request", (req) => {
      if (
        req.method() === "POST" &&
        /\/api\/(voice|transcribe|analysis)/.test(req.url())
      )
        calls.push(req.url());
    });
    await page.goto("/app/paco?intent=raconter");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const draft = page.getByRole("textbox", { name: "Message", exact: true });
    const lesson = "Aujourd’hui j’ai réussi un créneau sans aide.";
    await draft.fill(lesson);
    await expect(page.getByText(/Sans ton accord/)).toBeVisible();
    await expect(button("Enregistrer un vocal")).toHaveCount(0);
    await button("Activer l’aide IA de Paco").click();
    await button("J’autorise l’IA de Paco").click();
    await button("Activer mes bilans").click();
    await expect(button("Activer mes bilans")).toHaveCount(0);
    await expect(
      page.getByText(/Limite de réponses IA atteinte/),
    ).toBeVisible();
    await expect(button("Enregistrer un vocal")).toBeVisible();
    await expect(draft).toHaveValue(lesson);
    expect(turns).toEqual([]);
    await button("Envoyer à Paco").click();
    await expect(draft).toBeEditable();
    await expect(draft).toHaveValue("");
    await expect(page.locator('[data-message="assistant"]')).toHaveCount(1);
    expect(turns).toEqual([
      expect.objectContaining({
        localOnly: true,
        conversationId: userId,
        text: lesson,
      }),
    ]);
    const journal = await (
      await page.request.get("/api/journal", { headers })
    ).json();
    expect(journal.days).toHaveLength(1);
    expect(journal.days[0].facts[0].help).toBe("alone");
    expect(calls).toEqual([]);
    const credit = await db.from("quotas").select("id").eq("user_id", userId);
    expect(credit.error).toBeNull();
    expect(credit.data).toEqual([]);
  });
});
