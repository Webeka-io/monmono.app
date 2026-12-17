import { test, expect } from "@playwright/test";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { admin, mailLink } from "./helpers";

test("Import réussi, relecture, report et refus avec les routes réelles sans fournisseur", async ({
  request,
  baseURL,
}) => {
  const db = admin(),
    email = randomUUID() + "@example.test",
    password = "test-" + randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const id = account.data.user.id;
  try {
    const origin = baseURL!;
    const headers = { origin, "x-student": id };
    const post = (route: string, data: object) =>
      request.post("/api/" + route, { headers, data });
    expect((await post("push", { action: "read" })).status()).toBe(403);
    const login = await request.post("/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(login.ok()).toBe(true);
    const other = await request.post("/api/push", {
      headers: { origin, "x-student": randomUUID() },
      data: { action: "read" },
    });
    expect(other.status()).toBe(403);
    const read = await post("push", { action: "read" });
    expect(read.ok()).toBeTruthy();
    const status = await read.json();
    expect(status.primary).toBeNull();
    expect(status.settings).toMatchObject({
      topics: ["lesson", "exam"],
      time: "19:00",
      detailed: false,
    });
    const guest = {
      id: randomUUID(),
      exercise_id: "cycliste",
      choice: 1,
      version: 1,
      expires: Date.now() + 3600000,
    };
    expect(
      (await post("attempt", { ...guest, expires: Date.now() - 1 })).status(),
    ).toBe(410);
    expect(
      (
        await (
          await post("attempt", { ...guest, id: randomUUID(), choice: 0 })
        ).json()
      ).offerReminders,
    ).toBeUndefined();
    expect(await (await post("attempt", guest)).json()).toMatchObject({
      correct: true,
      offerReminders: true,
    });
    expect(
      (await (await post("attempt", guest)).json()).offerReminders,
    ).toBeUndefined();
    const deferred = await (await post("push", { action: "defer" })).json();
    expect(Date.parse(deferred.deferUntil)).toBeGreaterThan(
      Date.now() + 13.99 * 86400000,
    );
    expect(
      (await (await post("attempt", { ...guest, id: randomUUID() })).json())
        .offerReminders,
    ).toBeUndefined();
    expect(
      (await (await post("push", { action: "denied" })).json()).denied,
    ).toBe(true);
    expect(
      (
        await post("push", {
          action: "save",
          settings: { ...status.settings, topics: [] },
        })
      ).ok(),
    ).toBe(false);
    const disable = await post("push", { action: "disable-all" });
    expect((await disable.json()).active).toBe(false);
    const copy = await (await request.get("/api/export")).json();
    expect(copy.reminders).toMatchObject({ enabled: false, denied: true });
    expect(JSON.stringify(copy.reminders)).not.toMatch(
      /endpoint|key|device|signature/,
    );
    const logout = await request.post("/auth/logout", {
      headers: { origin },
      maxRedirects: 0,
    });
    expect(logout.status()).toBe(303);
    expect((await post("push", { action: "read" })).status()).toBe(403);
    const back = await request.get("/app/rappel/" + randomUUID(), {
      maxRedirects: 0,
    });
    expect(back.status()).toBe(303);
    expect(back.headers().location).toContain(
      "/connexion?next=%2Fapp%2Frappel%2F",
    );
  } finally {
    await db.auth.admin.deleteUser(id);
  }
});

test("Appareil partagé · reconnexion, changement de compte et lien PKCE sans JavaScript", async ({
  playwright,
  baseURL,
}) => {
  const db = admin();
  const origin = baseURL!;
  const headers = { origin };
  const users: string[] = [];
  const account = async () => {
    const email = randomUUID() + "@example.test",
      password = "test-" + randomUUID();
    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    users.push(data.user.id);
    return { email, password };
  };
  try {
    const first = await account(),
      second = await account();
    const p_user = users[0];
    const enabled = async () => {
      const { data, error } = await db.rpc("push_preferences", {
        p_user,
        p_action: "export",
        p_input: {},
      });
      if (error) throw error;
      return data;
    };
    for (const mode of ["login", "recovery"]) {
      const token = randomBytes(32).toString("base64url");
      const device = createHash("sha256").update(token).digest("hex");
      const { data, error } = await db.rpc("push_preferences", {
        p_user,
        p_action: "enable",
        p_input: {
          device,
          endpoint: randomBytes(32).toString("hex"),
          encrypted: "fake",
          key: "test",
          settings: {
            timezone: "Europe/Paris",
            time: "19:00",
            topics: ["lesson"],
            detailed: false,
          },
        },
      });
      if (error) throw error;
      expect(data).toMatchObject({ primary: "here" });
      const browser = await playwright.request.newContext({
        baseURL,
        storageState: {
          origins: [],
          cookies: [
            {
              name: "mm-push",
              value: token,
              domain: new URL(origin).hostname,
              path: "/",
              expires: -1,
              httpOnly: true,
              secure: false,
              sameSite: "Lax",
            },
          ],
        },
      });
      const connected = async () =>
        (await browser.storageState()).cookies.some(
          (c) => c.name === "mm-push" && c.value === token,
        );
      try {
        expect(await connected()).toBe(true);
        if (mode === "login") {
          const login = async (credentials: typeof first) => {
            const response = await browser.post("/auth/session", {
              headers,
              data: { mode: "login", next: "/app", ...credentials },
            });
            expect(response.status()).toBe(200);
          };
          await login(first);
          expect(await connected()).toBe(true);
          expect(await enabled()).toMatchObject({ primary: "elsewhere" });
          await login(second);
        } else {
          const forgot = await browser.post("/auth/session", {
            headers,
            data: { mode: "forgot", email: second.email },
          });
          expect(forgot.status()).toBe(200);
          expect(await connected()).toBe(true);
          const reset = await browser.get(
            await mailLink(second.email, "recovery"),
          );
          expect(new URL(reset.url()).pathname).toBe("/auth/nouveau");
        }
        expect(await connected()).toBe(false);
        expect(await enabled()).toMatchObject({ primary: null });
      } finally {
        await browser.dispose();
      }
    }
  } finally {
    await Promise.all(users.map((id) => db.auth.admin.deleteUser(id)));
  }
});
