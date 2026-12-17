import { defineConfig, devices, webkit } from "@playwright/test";
import base from "./playwright.config";

// Une page contrôlée par le service worker échappe à page.route sur WebKit.
// Isoler les scénarios avec des doubles réseau et garder la PWA active ailleurs.
const intercepted = /[\\/](?:journal|landing-cache)\.spec\.ts$/;

export default defineConfig({
  ...base,
  outputDir: "test-results/webkit",
  use: {
    ...devices["iPhone 13"],
    ...base.use,
    browserName: "webkit",
    launchOptions: { executablePath: webkit.executablePath() },
  },
  projects: [
    { name: "webkit", testIgnore: intercepted },
    {
      name: "webkit-interceptions",
      testMatch: intercepted,
      use: { serviceWorkers: "block" },
    },
  ],
});
