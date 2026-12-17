import { defineConfig, devices, webkit } from "@playwright/test";
import base from "./playwright.config";

// Le profil tactile conserve le viewport de référence et le port local du projet.
export default defineConfig({
  ...base,
  outputDir: "test-results/webkit",
  use: {
    ...devices["iPhone 13"],
    ...base.use,
    browserName: "webkit",
    launchOptions: { executablePath: webkit.executablePath() },
  },
});
