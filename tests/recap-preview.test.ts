import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exercises } from "@/lib/catalog";
import {
  previewDirectory,
  recapIndex,
  readPreview,
} from "@/lib/library/recap-preview";

test("Mémos privés · boucle locale, empreinte du contenu et du MP4, lecture partielle", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "recaps-"));
  const old = process.env;
  t.after(async () => {
    process.env = old;
    await rm(dir, { recursive: true, force: true });
  });
  process.env = {
    ...old,
    SUPABASE_ENV: "local",
    APP_URL: "http://127.0.0.1:3000",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    PACO_RECAP_LOCAL_DIR: dir,
  };
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  assert.equal(previewDirectory(), dir);
  for (const change of [
    { VERCEL: "1" },
    { SUPABASE_ENV: "preview" },
    { VERCEL_ENV: "production" },
    { APP_URL: "https://www.monmono.app" },
    { PACO_RECAP_LOCAL_DIR: "./public" },
  ])
    assert.equal(previewDirectory({ ...process.env, ...change }), null);
  const item = exercises.find((x) => x.id === "cycliste")!;
  const hash = (s: string) => createHash("sha256").update(s).digest("hex");
  const file = "exercise--cycliste.mp4";
  const data = {
    file,
    title: item.title,
    theme: "Priorités",
    durationMs: 12000,
    digest: hash(JSON.stringify(item)),
    sha256: hash("0123456789"),
    bytes: 10,
    captions: [{ label: "Paco", text: "Exemple" }],
  };
  const save = (o: object) =>
    writeFile(
      join(dir, "index.json"),
      JSON.stringify({
        version: 1,
        testOnly: true,
        publishable: false,
        audio: false,
        items: [{ ...data, ...o }],
      }),
    );
  const read = (name = file, range = "bytes=3-5") =>
    readPreview(
      new Request(
        "http://127.0.0.1:3000/api/studio-paco/recaps?file=" +
          encodeURIComponent(name),
        { headers: { range } },
      ),
    );
  await save({});
  await writeFile(join(dir, file), "0123456789");
  assert.equal((await recapIndex()).length, 1);
  const res = await read();
  assert.equal(res.status, 206);
  assert.match(res.headers.get("cache-control") || "", /no-store/);
  assert.equal(await res.text(), "345");
  assert.equal((await read(file, "bytes=10-")).status, 416);
  assert.equal((await read("../" + file)).status, 404);
  await writeFile(join(dir, file), "0123456780");
  assert.equal((await read()).status, 404);
  await save({ digest: "0".repeat(64) });
  assert.equal((await recapIndex()).length, 0);
});
