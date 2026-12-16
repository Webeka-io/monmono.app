import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const [url, dir] = process.argv.slice(2);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [320, 720],
    [768, 1024],
    [1280, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images].map((img) => {
          return img.decode();
        }),
      );
    });
    await page.screenshot({
      path: dir + "/" + width + ".png",
      fullPage: true,
      animations: "disabled",
    });
    await page.close();
  }
} finally {
  await browser.close();
}
