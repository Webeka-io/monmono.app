import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createUpload,
  downloadImport,
  exportExists,
  localMedia,
  localStorageEnabled,
  signExport,
  storageReady,
  storeOutput,
} from "@/lib/studio/storage";
import { normalize, referenceMedia } from "../worker/video";

const url = (path: string) => new URL(path, "http://127.0.0.1:3000");

test("Stockage local privé, écriture unique, intégrité, signatures expirées et lecture partielle", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "studio-media-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  Object.assign(process.env, {
    SUPABASE_ENV: "local",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    APP_URL: "http://127.0.0.1:3000",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    SUPABASE_SECRET_KEY: randomBytes(32).toString("hex"),
    PACO_LOCAL_STORAGE_DIR: dir,
    PACO_STORAGE: "local",
  });
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  assert.ok(await storageReady());
  const key = randomUUID() + "/" + randomUUID() + ".mp4";
  const upload = (await createUpload(key)).url;
  const put = (len: number, path = upload) =>
    localMedia(
      new Request(url(path), {
        method: "PUT",
        body: "abcd",
        headers: { "Content-Type": "video/mp4", "Content-Length": String(len) },
      }),
    );
  assert.equal((await put(95_000_001)).status, 413);
  assert.equal((await put(4, upload + "&expires=0")).status, 404);
  assert.equal((await put(4)).status, 201);
  assert.equal((await put(4)).status, 404);
  const file = join(dir, "copy.mp4");
  await downloadImport(key, file);
  assert.equal(await readFile(file, "utf8"), "abcd");
  await storeOutput(key, file);
  await assert.rejects(storeOutput(key, file));
  assert.ok(
    await exportExists(key, createHash("sha256").update("abcd").digest("hex")),
  );
  assert.equal(await exportExists(key, "0".repeat(64)), false);
  const signed = await signExport(key, 1);
  const chunk = await localMedia(
    new Request(url(signed), { headers: { range: "bytes=1-2" } }),
  );
  assert.equal(chunk.status, 206);
  assert.equal(await chunk.text(), "bc");
  assert.equal((await put(4, signed)).status, 404);
  await assert.rejects(signExport("../sensible.mp4", 1));
  await assert.rejects(signExport(key, 7201));
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 2000);
  assert.equal((await localMedia(new Request(url(signed)))).status, 404);
  process.env.VERCEL = "1";
  assert.equal(localStorageEnabled(), false);
});

const ffmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
test(
  "Contrôle FFmpeg réel et exclusion des médias de démonstration après réencodage",
  { skip: !ffmpeg && "FFmpeg requis" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "studio-video-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = join(dir, "source.mp4");
    const output = join(dir, "result.mp4");
    const signal = new AbortController().signal;
    assert.ok(
      await referenceMedia(
        "public/monmono/reel.mp4",
        "autre-empreinte",
        signal,
      ),
    );
    assert.equal(
      spawnSync("ffmpeg", [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=red:size=270x480:rate=30",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=720:sample_rate=48000",
        "-t",
        "3.2",
        "-metadata",
        "comment=PACO_TEST_ONLY",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ac",
        "2",
        file,
      ]).status,
      0,
    );
    const report = await normalize(file, output, signal);
    assert.equal(report.testOnly, true);
    assert.equal(report.frames, 96);
    assert.ok(report.audioBps >= 115200 && report.audioBps <= 128000);
    assert.ok(report.videoPeakBps <= 5_000_000);
    assert.ok(Math.abs(report.endDeltaMs) <= 34);
    assert.equal(
      report.sha256,
      createHash("sha256")
        .update(await readFile(output))
        .digest("hex"),
    );
    const invalid = join(dir, "invalid.mp4");
    await writeFile(invalid, "not-a-movie");
    await assert.rejects(normalize(invalid, output, signal), /Décodage/);
    const shifted = join(dir, "shift.mp4");
    assert.equal(
      spawnSync("ffmpeg", [
        "-v",
        "error",
        "-i",
        file,
        "-itsoffset",
        "0.5",
        "-i",
        file,
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-c",
        "copy",
        shifted,
      ]).status,
      0,
    );
    await assert.rejects(normalize(shifted, output, signal), /Décalage/);
  },
);

test("Contrat Supabase Storage simulé, bucket privé, URL limitée au projet et SHA du flux", async (t) => {
  const key = randomUUID() + "/" + randomUUID() + ".mp4";
  const project = "unitmonmono";
  const origin = "https://" + project + ".supabase.co";
  const body = Buffer.from("fixture");
  let other = false;
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init: RequestInit) => {
      const url = new URL(
        input instanceof Request ? input.url : input.toString(),
      );
      assert.equal(url.origin, origin);
      assert.equal(init.redirect, "error");
      const path = url.pathname;
      if (path.includes("/bucket/"))
        return Response.json({
          public: other,
          file_size_limit: 95_000_000,
          allowed_mime_types: ["video/mp4", "image/jpeg"],
        });
      if (path.includes("/upload/sign/"))
        return Response.json({
          url: "/object/upload/sign/paco-imports/" + key + "?token=unit",
        });
      if (path.includes("/object/sign/"))
        return Response.json({
          signedURL:
            "/object/sign/" +
            (other ? "nonautorise" : "paco-exports") +
            "/" +
            key +
            "?token=unit",
        });
      if (path.endsWith("/paco-exports/" + key)) return new Response(body);
      throw new Error("Requête imprévue");
    },
  );
  Object.assign(process.env, {
    SUPABASE_ENV: "preview",
    VERCEL_ENV: "preview",
    SUPABASE_PREVIEW_PROJECT_REF: project,
    NEXT_PUBLIC_SUPABASE_URL: origin,
    APP_URL: "https://demo.invalid",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    SUPABASE_SECRET_KEY: randomBytes(32).toString("hex"),
  });
  assert.equal(localStorageEnabled(), false);
  assert.ok(await storageReady());
  assert.equal(
    (await createUpload(key)).url,
    origin +
      "/storage/v1/object/upload/sign/paco-imports/" +
      key +
      "?token=unit",
  );
  assert.equal(
    await signExport(key, 600),
    origin + "/storage/v1/object/sign/paco-exports/" + key + "?token=unit",
  );
  assert.ok(
    await exportExists(key, createHash("sha256").update(body).digest("hex")),
  );
  other = true;
  assert.equal(await storageReady(), false);
  await assert.rejects(signExport(key, 90));
});
