import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// Do not pass the system Chromium binary to the WebKit runner.
const webkit = process.env.MM_BROWSER === "webkit";
export default defineConfig({
  testDir: "e2e",
  timeout: 90000,
  workers: 1,
  expect: { timeout: 12000 },
  use: {
    actionTimeout: 14000,
    baseURL:
      "http://127.0.0.1:" +
      (process.env.MM_LOCAL_PORT === "3011" ? "3011" : "3000"),
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    viewport: { width: 390, height: 844 },
    browserName: webkit ? "webkit" : "chromium",
    launchOptions: webkit
      ? {}
      : {
          executablePath:
            process.env.CHROMIUM_PATH ||
            (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
        },
  },
});
