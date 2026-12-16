// Local, isolated technical playback. No Studio session, preview or review event.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";

async function playback() {
  const [weekly, library] = process.argv.slice(2);
  if (!weekly || !library)
    throw Error(
      "Indique les dossiers des sept simulations et des quatre pilotes.",
    );
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    for (const name of [
      "01",
      "02",
      "03",
      "paco-app-10",
      "paco-app-13",
      "paco-app-14",
      "paco-app-29",
    ]) {
      const path = name.startsWith("paco")
        ? join(library, name, "episode")
        : join(weekly, name);
      const [body, vtt] = await Promise.all([
        readFile(path + ".mp4"),
        readFile(path + ".vtt", "utf8"),
      ]);
      assert.ok(body.includes("PACO_TEST_ONLY"));
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        serviceWorkers: "block",
      });
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== "http://127.0.0.1:8898") return route.abort();
        if (url.pathname === "/demo.mp4")
          return route.fulfill({ body, contentType: "video/mp4" });
        if (url.pathname === "/fr.vtt")
          return route.fulfill({ body: vtt, contentType: "text/vtt" });
        return route.fulfill({
          contentType: "text/html",
          body: '<video controls playsinline width="390" height="693" preload="auto" src="/demo.mp4"><track kind="captions" label="Français" srclang="fr" src="/fr.vtt" default></video>',
        });
      });
      await page.goto("http://127.0.0.1:8898");
      for (const muted of [false, true]) {
        const result = await page
          .locator("video")
          .evaluate(async (video: HTMLVideoElement, mute) => {
            video.muted = mute;
            video.textTracks[0].mode = mute ? "showing" : "hidden";
            const full = new Promise<void>((ok, fail) => {
              const timeout = setTimeout(
                () => fail(Error("Lecture bloquée")),
                180000,
              );
              video.onerror = () => fail(Error("Média illisible"));
              video.onended = () => {
                clearTimeout(timeout);
                ok();
              };
            });
            await video.play();
            await full;
            return {
              duration: video.duration,
              muted: video.muted,
              width: video.videoWidth,
              height: video.videoHeight,
              played:
                video.played.length === 1 &&
                video.played.start(0) < 0.1 &&
                video.played.end(0) >= video.duration - 0.1,
              cues: video.textTracks[0].cues?.length,
              frames: video.getVideoPlaybackQuality().totalVideoFrames,
              dropped: video.getVideoPlaybackQuality().droppedVideoFrames,
            };
          }, muted);
        console.log(JSON.stringify({ name, ...result }));
        assert.ok(result.played && result.muted === muted && result.frames > 0);
        assert.deepEqual([result.width, result.height], [1080, 1920]);
        assert.equal(result.cues, vtt.split(" --> ").length - 1);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
playback().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
