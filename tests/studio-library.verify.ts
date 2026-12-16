// Isolated files, no account, database, external provider or review event.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";
import { catalogue, type Dossier } from "../lib/library/catalogue";
import { captions as checkCaptions } from "../lib/studio/captions";
import { verifyKit } from "../worker/engine";
import { libraryPlan, renderLibrary } from "../worker/engine/library";
import { captions, inspectRender } from "../worker/engine/quality";
import { demoDossier } from "../worker/library-demo";
import { inspectExport } from "../worker/video";

type Demo = Awaited<ReturnType<typeof renderLibrary>>;

async function create(root: string, script: Dossier, signal: AbortSignal) {
  assert.equal(process.env.PACO_RENDER_OFFLINE, "true");
  assert.equal(process.env.SUPABASE_ENV, "local");
  const tmp = await mkdtemp(join(root, ".work-"));
  const target = join(root, script.id);
  try {
    const r = await renderLibrary({ dir: tmp, script, signal, offline: true });
    assert.ok(r.testOnly);
    const pack = join(tmp, "pack");
    await mkdir(pack, { mode: 0o700 });
    for (const clip of [r.master, r.question, r.correction]) {
      if (!clip) continue;
      const file = basename(clip.mp4);
      await copyFile(clip.mp4, join(pack, file));
      await writeFile(join(pack, file.replace(/\.mp4$/, ".vtt")), clip.vtt);
      clip.mp4 = join(target, file);
    }
    for (const file of ["episode.srt", "manifest.json", "poster.jpg"])
      await copyFile(join(tmp, file), join(pack, file));
    r.poster = join(target, "poster.jpg");
    await writeFile(
      join(pack, "dossier.json"),
      JSON.stringify(script, null, 2),
    );
    await writeFile(join(pack, "result.json"), JSON.stringify(r, null, 2));
    await rename(pack, target);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

async function check(dir: string, script: Dossier, signal: AbortSignal) {
  const text = (file: string) => readFile(join(dir, file), "utf8");
  const result: Demo = JSON.parse(await text("result.json"));
  const plan = libraryPlan(script);
  assert.deepEqual(libraryPlan(JSON.parse(await text("dossier.json"))), plan);
  assert.ok(
    result.testOnly && result.technical.ok && result.technical.testOnly,
  );
  const clip = async (value: Demo["master"], name: string) => {
    const report = await inspectExport(join(dir, name + ".mp4"), signal, true);
    assert.equal(report.sha256, value.sha256);
    assert.ok(report.marked);
    assert.equal(Math.round(report.duration * 1000), value.durationMs);
    assert.equal(await text(name + ".vtt"), value.vtt);
    assert.equal(checkCaptions(value.vtt, value.durationMs).error, null);
    return report;
  };
  const report = await clip(result.master, "episode");
  const { proof, shots, cues } = await inspectRender(
    join(dir, "manifest.json"),
    join(dir, "poster.jpg"),
    result.master.vtt,
    await text("episode.srt"),
    report,
    true,
    plan,
    signal,
    join(dir, "episode.mp4"),
  );
  assert.equal(result.technical.sha256, report.sha256);
  assert.equal(result.technical.timelineSha256, proof.timelineSha256);
  assert.equal(result.technical.posterSha256, proof.posterSha256);
  assert.deepEqual(
    result.chapters,
    shots.flatMap((s, i) =>
      s.chapter && s.chapter !== shots[i - 1]?.chapter
        ? [{ title: s.chapter, ms: Math.round((s.first * 1000) / 30) }]
        : [],
    ),
  );
  if (script.format === "defi") {
    assert.ok(result.question && result.correction);
    const q = await clip(result.question, "question");
    const a = await clip(result.correction, "correction");
    assert.equal(q.frames, shots[1].first);
    assert.equal(a.frames, report.frames - shots[1].last);
    const start = Math.round(shots[1].endSample / 48);
    assert.equal(result.question.transcript, script.question);
    assert.equal(
      result.question.vtt,
      captions(cues.filter((c) => c.start < start)),
    );
    assert.equal(
      result.correction.vtt,
      captions(
        cues.filter((c) => c.start >= start),
        "vtt",
        start,
      ),
    );
    assert.match(result.correction.transcript, /^Minute, je balise !/);
  } else assert.ok(!result.question && !result.correction);
  return { id: script.id, ...report, ...proof };
}

async function main() {
  const [, , path, ...args] = process.argv;
  if (!path) throw Error("Indique un dossier de démonstration privé.");
  const root = resolve(path);
  await mkdir(root, { mode: 0o700, recursive: true });
  assert.equal(await realpath(root), root);
  assert.ok(relative(process.cwd(), root).startsWith(".." + sep));
  assert.equal((await stat(root)).mode & 0o077, 0);
  await verifyKit();
  const ids = args.filter((a) => a !== "--render");
  const selected = catalogue.filter((c) => !ids.length || ids.includes(c.id));
  assert.equal(selected.length, ids.length || 30);
  const pilot = (id: string) => Number(/-(10|13|14|29)$/.test(id));
  const hashes = new Set<string>();
  for (const item of selected.sort((a, b) => pilot(b.id) - pilot(a.id))) {
    try {
      const signal = AbortSignal.timeout(45 * 60_000);
      const script = demoDossier(item);
      const dir = join(root, item.id);
      if (args.includes("--render") && !existsSync(dir))
        await create(root, script, signal);
      assert.equal(await realpath(dir), dir);
      const row = await check(dir, script, signal);
      for (const hash of [row.sha256, row.pictureSha256]) {
        assert.ok(!hashes.has(hash), "Export identique à un autre épisode.");
        hashes.add(hash);
      }
      console.info(JSON.stringify(row));
    } catch (error) {
      console.error(item.id, error);
      process.exitCode = 1;
    }
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
