import { chromium } from "@playwright/test";
import { appendFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { join } from "node:path";
import { prepare, mockPaco, mockAnswer } from "./fixtures.ts";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://127.0.0.1:3000" },
    label: { type: "string", default: "before" },
    other: { type: "string" },
    otherLabel: { type: "string", default: "after" },
    runs: { type: "string", default: "10" },
    scenario: { type: "string", default: "all" },
    profile: { type: "string", default: "all" },
    out: { type: "string", default: "test-results/perf" },
    shots: { type: "boolean" },
    paired: { type: "boolean" },
  },
});
const targets = [[values.url, values.label]];
if (values.other) targets.push([values.other, values.otherLabel]);
const runs = Number(values.runs);
const choices = (arg, all) => {
  const list = arg === "all" ? all : arg.split(",");
  if (list.some((item) => !all.includes(item))) throw Error("Choix inconnu");
  return list;
};
const profiles = choices(values.profile, ["mobile", "desktop"]);
const scenarios = choices(values.scenario, [
  "guest",
  "connected",
  "fresh",
  "heavy",
]);
if (!Number.isSafeInteger(runs) || runs < 1)
  throw Error("Nombre de passages incorrect");
mkdirSync(values.out, { recursive: true });
const file = (label) => join(values.out, label + ".jsonl");
for (const [url, label] of targets) {
  // A login state must never be sent to a different host.
  if (
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(url) ||
    !/^[a-zA-Z0-9_-]+$/.test(label)
  )
    throw Error("Origine locale et étiquette simple requises");
  writeFileSync(file(label), "", { flag: "wx" });
}

// Installed before any page script. No DOM content is recorded.
function observe() {
  const metrics = (window.mm = { cls: 0, tasks: [], click: 0 });
  let start = 0,
    last = 0,
    sum = 0;
  addEventListener("click", (e) => (metrics.click = e.timeStamp), true);
  if (location.pathname === "/") {
    new PerformanceObserver((list) => {
      if (!list.getEntries().some((e) => e.name === "first-contentful-paint"))
        return;
      // The callback can be delivered after the paint. Do not copy any DOM
      // content. A still-visible loading status is positive evidence only.
      metrics.fcpView = document
        .querySelector(".hero a.primary, .watch")
        ?.getClientRects().length
        ? "landing"
        : document
              .querySelector('p.standalone[role="status"]')
              ?.getClientRects().length
          ? "loading"
          : "other";
    }).observe({ type: "paint", buffered: true });
  }
  for (const type of ["largest-contentful-paint", "layout-shift", "longtask"]) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (type === "largest-contentful-paint") {
          metrics.lcp = Math.round(e.startTime);
          const asset = e.url && new URL(e.url).pathname;
          metrics.lcpElement = asset?.startsWith("/monmono/")
            ? asset
            : (e.element?.tagName ?? "autre");
        } else if (type === "layout-shift" && !e.hadRecentInput) {
          if (e.startTime - last > 1000 || e.startTime - start > 5000) {
            start = e.startTime;
            sum = 0;
          }
          last = e.startTime;
          sum += e.value;
          metrics.cls = Math.max(metrics.cls, sum);
        } else if (type === "longtask")
          metrics.tasks.push([e.startTime, e.duration]);
      }
    }).observe({ type, buffered: true });
  }
}

// Require an attached click handler for SSR controls. Pinned React 19 exposes
// host props after hydration. The action and the destination are also tested.
function ready({ scenario, account, answer }) {
  const q = (s) => document.querySelector(s);
  function visible(el) {
    if (
      !el ||
      !el.getClientRects().length ||
      !el.checkVisibility({ visibilityProperty: true })
    )
      return false;
    const rect = el.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  }
  function interactive(s) {
    const el = q(s);
    return (
      visible(el) &&
      Object.keys(el).some(
        (k) =>
          k.startsWith("__reactProps$") && typeof el[k]?.onClick === "function",
      )
    );
  }
  if (scenario === "public")
    return (
      // Compare both the historical presentation and the coaching entry.
      (interactive(".watch") ||
        (visible(q('.hero a[href="#exemple"]')) &&
          visible(
            q(
              account === "guest"
                ? '.hero a[href="/inscription?next=%2Fapp%2Fpaco"]'
                : '.hero a[href="/app/paco"]',
            ),
          ) &&
          q(".login")?.getAttribute("href") ===
            (account === "guest" ? "/connexion" : "/app"))) &&
      q(".login")?.textContent.trim() ===
        (account === "guest" ? "Se connecter" : "Mon espace")
    );
  if (scenario === "home" || scenario === "return")
    return (
      // Empty Progression has its own primary link to the same intent.
      // Require the home introduction as well, even during a route change.
      location.pathname === "/app" &&
      !!q('main section img[alt="Paco"]') &&
      interactive(
        'main a.primary[href="/app/paco"], main a.primary[href^="/app/paco?intent="]',
      ) &&
      (account === "fresh" ||
        !!q(
          'main a[href^="/app/progression?date="], main a[href^="/app/progression?tab=progression&date="]',
        )) &&
      !q('main [role="alert"]')
    );
  if (scenario === "paco")
    return (
      visible(q('textarea[aria-label="Message"]:enabled:not([readonly])')) &&
      !!q('[role="log"]') &&
      !q('main [role="alert"]')
    );
  if (["progression", "back", "reload"].includes(scenario)) {
    if (location.pathname !== "/app/progression") return false;
    // The goals view only displays its primary link after the journal read.
    // The comparison target may still open directly on the previous reports.
    if (q("#tab-objectifs"))
      return (
        !!q('#tab-objectifs[aria-selected="true"]') &&
        interactive('#panel-objectifs a.primary[href^="/app/paco"]') &&
        !q('#panel-objectifs [role="alert"]')
      );
    return account === "fresh"
      ? interactive('[aria-labelledby="bilans"] a.primary')
      : visible(q('details[id^="bilan-"][open] dl dd')) &&
          !!q('details[open] a[href^="/app/paco"]');
  }
  if (scenario === "text")
    return [...document.querySelectorAll('[role="log"] p')].some((p) => {
      if (!p.textContent.includes(answer)) return false;
      // A vocal arrives with a folded transcript. Require the exact answer
      // and the live player, rather than counting a hidden paragraph alone.
      return (
        visible(p) ||
        (!!p.closest('[data-message="assistant"] details') &&
          interactive('[role="log"] button[aria-label="Écouter Paco"]:enabled'))
      );
    });
  const media = q(
    scenario === "media"
      ? "dialog[open] video, main .scene-wrap video"
      : "audio[data-vocal]",
  );
  return (
    !!media && !media.paused && media.readyState >= 3 && media.currentTime > 0
  );
}

async function pair(browser, accounts, url, label, profile, flow, run) {
  const mobile = profile === "mobile";
  const account = flow === "connected" ? "heavy" : flow;
  const landing = flow === "guest" || flow === "connected";
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    serviceWorkers: "block",
    storageState: accounts?.[account],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(observe);
  if (!landing) await mockPaco(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: mobile ? 80 : 20,
    downloadThroughput: (mobile ? 9 : 50) * 125000,
    uploadThroughput: (mobile ? 1.5 : 10) * 125000,
    connectionType: mobile ? "cellular4g" : "ethernet",
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: mobile ? 4 : 1 });
  const requests = new Map();
  let errors = 0,
    pageErrors = 0,
    httpErrors = {},
    networkErrors = 0,
    cancelled = 0,
    consoleErrors = 0;
  page.on("pageerror", () => {
    errors++;
    pageErrors++;
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors++;
      consoleErrors++;
    }
  });
  cdp.on("Network.requestWillBeSent", ({ requestId, request, type }) => {
    if (!request.url.startsWith(url + "/")) return;
    const path = new URL(request.url).pathname;
    const headers = Object.keys(request.headers).map((h) => h.toLowerCase());
    const pre =
      headers.includes("next-router-prefetch") ||
      headers.includes("next-router-segment-prefetch") ||
      request.headers.Purpose === "prefetch";
    const route = [
      "/",
      "/defis",
      "/app",
      "/app/paco",
      "/app/progression",
      "/api/chat",
      "/api/journal",
      "/api/quotas",
      "/api/transcribe",
      "/api/session",
      "/api/push",
      "/api/billing/status",
    ].includes(path)
      ? path
      : "autre";
    requests.set(requestId, {
      type,
      route,
      pre,
      method: request.method,
      bytes: 0,
      finished: false,
    });
  });
  cdp.on("Network.responseReceived", ({ requestId, response }) => {
    const entry = requests.get(requestId);
    if (!entry) return;
    entry.status = response.status;
    if (response.status >= 400) {
      errors++;
      const key = response.status + " " + entry.route;
      httpErrors[key] = (httpErrors[key] || 0) + 1;
    }
    const id = response.headers["x-mm-perf"];
    if (id && /^[a-f0-9-]{36}$/.test(id)) entry.id = id;
  });
  cdp.on("Network.dataReceived", ({ requestId, encodedDataLength }) => {
    const entry = requests.get(requestId);
    if (entry) entry.bytes += encodedDataLength;
  });
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const entry = requests.get(requestId);
    if (entry) {
      entry.bytes = encodedDataLength;
      entry.finished = true;
    }
  });
  cdp.on("Network.loadingFailed", ({ requestId, canceled }) => {
    const entry = requests.get(requestId);
    if (!entry) return;
    entry.finished = true;
    if (canceled) cancelled++;
    else {
      networkErrors++;
      errors++;
    }
  });
  let current, stage;
  async function measure(scenario, action, full = false) {
    current = scenario;
    stage = "action";
    requests.clear();
    errors = 0;
    pageErrors = 0;
    networkErrors = cancelled = 0;
    httpErrors = {};
    consoleErrors = 0;
    await action();
    stage = "interactive";
    await page.waitForFunction(ready, {
      scenario,
      account,
      answer: mockAnswer,
    });
    stage = "paint";
    const data = await page.evaluate(async (full) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const start = full ? 0 : window.mm.click;
      return { ms: Math.round(performance.now() - start), start };
    }, full);
    if (full) {
      stage = "load";
      await page.waitForLoadState("load");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
    }
    // Fixed observation window for pre-click transfers, distinct from user time.
    await page.waitForTimeout(full ? 500 : 100);
    const perf = await page.evaluate(
      ({ full, start }) => {
        const tasks = window.mm.tasks.filter(([t]) => t >= start);
        const n = performance.getEntriesByType("navigation")[0];
        const paint = performance.getEntriesByName("first-contentful-paint")[0];
        const { lcp, lcpElement, cls } = window.mm;
        // Only retain time offsets for static resource categories. A literal
        // URL can include query parameters or a student identifier.
        const lastResponse = {};
        if (full) {
          for (const resource of performance.getEntriesByType("resource")) {
            const path = new URL(resource.name).pathname;
            const key = path.endsWith(".css")
              ? "css"
              : path.endsWith(".js")
                ? "script"
                : path.endsWith(".woff")
                  ? "font"
                  : path === "/api/session"
                    ? "session"
                    : path === "/monmono/paysage.svg"
                      ? "landscape"
                      : path === "/monmono/paco-conseil.webp"
                        ? "portrait"
                        : null;
            if (key)
              lastResponse[key] = Math.max(
                lastResponse[key] ?? 0,
                Math.round(resource.responseEnd),
              );
          }
        }
        return {
          ...(full && {
            lastResponse,
            fcpView: window.mm.fcpView,
            ttfb: Math.round(n.responseStart),
            fcp: paint && Math.round(paint.startTime),
            lcp,
            lcpElement,
            cls: +cls.toFixed(5),
          }),
          longTasks: tasks.length,
          blocking: Math.round(tasks.reduce((s, [, d]) => s + d - 50, 0)),
        };
      },
      { full, start: data.start },
    );
    const rows = [...requests.values()];
    const types = {},
      traces = {},
      calls = {};
    let bytes = 0,
      anticipations = 0,
      preloadBytes = 0;
    for (const r of rows) {
      types[r.type] = (types[r.type] || 0) + r.bytes;
      bytes += r.bytes;
      if (r.id) traces[r.id] = r.route;
      if (
        r.type === "Fetch" ||
        r.type === "XHR" ||
        r.route.startsWith("/api/")
      ) {
        const name = r.method + " " + r.route;
        calls[name] = (calls[name] ?? 0) + 1;
      }
      if (r.pre) {
        anticipations++;
        preloadBytes += r.bytes;
      }
    }
    save({
      scenario,
      ms: data.ms,
      ...perf,
      bytes,
      js: types.Script ?? 0,
      types,
      requests: rows.length,
      unfinished: rows.filter((r) => !r.finished).length,
      anticipations,
      preloadBytes,
      calls,
      traces,
      errors,
    });
    if (
      values.shots &&
      run === 1 &&
      cache === "cold" &&
      ["home", "progression", "public", "paco"].includes(scenario)
    ) {
      await page.screenshot({
        path: join(
          values.out,
          [label, profile, account, scenario].join("-") + ".png",
        ),
        scale: "css",
        animations: "disabled",
        caret: "hide",
      });
    }
  }
  let cache;
  function save(data) {
    appendFileSync(
      file(label),
      JSON.stringify({
        label,
        environment: "local",
        profile,
        cache,
        account,
        run,
        pageErrors,
        networkErrors,
        cancelled,
        httpErrors,
        consoleErrors,
        ...data,
      }) + "\n",
    );
  }
  const nav = (path) =>
    page
      .locator('nav[aria-label="Espace élève"] a[href="/app' + path + '"]')
      .click();
  try {
    for (cache of ["cold", "warm"]) {
      // Preserve the HTTP cache, discard the previous document and Next router cache.
      if (cache === "warm") await page.goto("about:blank");
      try {
        await measure(
          landing ? "public" : "home",
          () =>
            page.goto(url + (landing ? "/" : "/app"), { waitUntil: "commit" }),
          true,
        );
        if (landing) {
          if (flow === "guest")
            await measure("media", () =>
              page.locator('.watch, footer a[href="/defis"]').click(),
            );
          continue;
        }
        await measure("paco", () => nav("/paco"));
        await page
          .locator('textarea[aria-label="Message"]')
          .fill("Comment préparer ma prochaine leçon ?");
        await measure("text", () =>
          page.locator('button[aria-label="Envoyer à Paco"]').click(),
        );
        await measure("audio", () =>
          page.locator('button[aria-label="Écouter Paco"]').click(),
        );
        await measure("progression", () => nav("/progression"));
        await measure("return", () => nav(""));
        await measure("back", () =>
          page.evaluate(() => {
            window.mm.click = performance.now();
            history.back();
          }),
        );
        await measure(
          "reload",
          () => page.reload({ waitUntil: "commit" }),
          true,
        );
      } catch (e) {
        const failed = e.name === "TimeoutError" ? "timeout" : "interaction";
        // The renderer may also be unable to take a screenshot. Retain the
        // network progress observed by CDP, without raw routes or headers.
        const observed = [...requests.values()];
        save({
          scenario: current,
          failed,
          stage,
          errors,
          partial: {
            started: observed.length,
            received: observed.filter((r) => r.status).length,
            finished: observed.filter((r) => r.finished).length,
            document: observed.find((r) => r.type === "Document")?.status,
            scripts: observed.filter((r) => r.type === "Script" && r.finished)
              .length,
            session: observed
              .filter((r) => r.route === "/api/session")
              .map((r) => r.status ?? null),
          },
        });
        const steps = landing
          ? flow === "guest"
            ? ["public", "media"]
            : ["public"]
          : [
              "home",
              "paco",
              "text",
              "audio",
              "progression",
              "return",
              "back",
              "reload",
            ];
        for (const step of steps.slice(steps.indexOf(current) + 1))
          save({ scenario: step, failed: "not-reached" });
        console.warn(label, profile, flow, run, cache, current, failed);
        if (values.shots)
          await page
            .screenshot({
              path: join(values.out, "failure-" + current + ".png"),
              scale: "css",
            })
            .catch(() => {});
      }
    }
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  console.log(browser.version(), values.out);
  let accounts;
  try {
    if (scenarios.some((s) => s !== "guest"))
      accounts = await prepare(values.url);
    for (const profile of profiles)
      for (let run = 1; run <= runs; run++) {
        // Optional two independent contexts on the same version. Never
        // overlap competing builds. Reverse A/B on every other repetition.
        const width = values.paired ? 2 : 1;
        for (let i = 0; i < scenarios.length; i += width) {
          const flows = scenarios.slice(i, i + width);
          for (const [url, label] of run % 2
            ? targets
            : [...targets].reverse()) {
            console.log(profile, run, flows.join(","), label);
            await Promise.all(
              flows.map((flow) =>
                pair(browser, accounts, url, label, profile, flow, run),
              ),
            );
          }
        }
      }
  } finally {
    await browser.close();
    await accounts?.dispose();
  }
}
await main();
