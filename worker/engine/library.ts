import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, join, resolve, sep } from "node:path";
import { z } from "zod";
import {
  bounds,
  dossierSchema,
  dossierErrors,
  type Dossier,
} from "../../lib/library/catalogue";
import { extractClip, inspectExport, MediaError } from "../video";
import { renderPlan, verifyKit, type RenderOptions } from "./index";
import { captions, inspectRender, type Caption } from "./quality";

import { v2Hash } from "../../lib/studio/kit";
export { v2Hash };
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

// Separate, immutable update. The historical face module remains independently
// pinned. Neither the new bundle nor provider output can supply executable code.
export async function verifyPacoV2(kit: string, offline = false) {
  const dir = process.env.PACO_KIT_V2_DIR || resolve(kit, "../Paco-v2");
  if (!isAbsolute(dir))
    throw Error("PACO_KIT_V2_DIR doit être un chemin absolu.");
  const missing = "Paco-v2/empreintes.json absent ou non conforme.";
  const raw = await readFile(join(dir, "empreintes.json")).catch((error) => {
    if (offline && !process.env.PACO_KIT_V2_DIR && error.code === "ENOENT")
      return null;
    throw Error(missing);
  });
  if (!raw) return undefined;
  if (hash(raw) !== v2Hash) throw Error(missing);
  const root = await realpath(dir);
  const data = JSON.parse(raw.toString("utf8"));
  const files = data.files ?? data.fichiers ?? data;
  const entries = z
    .array(z.object({ path: z.string().min(1), sha256: z.hash("sha256") }))
    .min(4)
    .parse(
      Array.isArray(files)
        ? files
        : Object.entries(files).map(([path, sha256]) => ({ path, sha256 })),
    );
  const poses: Record<string, string> = {};
  for (const item of entries) {
    const relative = item.path.replace(/^Paco-v2\//, "");
    const path = await realpath(join(root, relative)).catch(() => null);
    if (
      !path ||
      !path.startsWith(root + sep) ||
      hash(await readFile(path)) !== item.sha256
    )
      throw Error("Fichier Paco-v2 manquant ou altéré · " + relative);
    const id = relative
      .match(/(?:^|\/)Paco[-_](conseil|volant|complice)(?:[-_]v2)?\.png$/i)?.[1]
      .toLowerCase();
    if (id) poses[id] = path;
  }
  if (Object.keys(poses).length !== 3)
    throw Error("Vérifie les poses conseil, volant et complice dans Paco-v2.");
  return poses;
}

type Options = RenderOptions & { script: Dossier };
type Clip = {
  mp4: string;
  sha256: string;
  durationMs: number;
  vtt: string;
  transcript: string;
};
type RenderedLibrary = {
  master: Clip;
  question?: Clip;
  correction?: Clip;
  poster: string;
  chapters: { title: string; ms: number }[];
  technical: Record<string, unknown>;
  testOnly: boolean;
};

function segment(
  mp4: string,
  report: Awaited<ReturnType<typeof inspectExport>>,
  cues: Caption[],
  offset = 0,
): Clip {
  return {
    mp4,
    sha256: report.sha256,
    durationMs: Math.round(report.duration * 1000),
    vtt: captions(cues, "vtt", offset),
    transcript: cues.map((c) => c.text).join("\n"),
  };
}

export function libraryPlan(script: Dossier) {
  const lesson = Number(script.id.slice(-2));
  const parts = script.beats.map(({ kind, gesture, text, chapter }) => ({
    kind,
    gesture,
    text,
    chapter,
  }));
  if (
    (lesson !== 28 &&
      !parts.some((p) => p.gesture === "route" || p.gesture === "repere")) ||
    (script.format === "defi" &&
      (parts[0].gesture !== "route" ||
        parts[2].gesture !== "route" ||
        parts[1].gesture !== "volant"))
  )
    throw new MediaError(
      "Prévois un plan animé de la situation et le replay du défi.",
    );
  // The local voice alone is paced for the target running time. Official takes
  // keep the provider recording and alignment, with no speed interpolation.
  const targets: Record<number, number> = {
    10: 155,
    13: 136,
    14: 142,
    29: 114,
  };
  const speed =
    targets[lesson] ??
    Math.min(
      164,
      Math.max(
        108,
        Math.round(
          (9 * script.transcript.length) /
            (script.seconds -
              (script.format === "defi" ? 8.6 : 4.6) -
              0.16 * parts.length),
        ),
      ),
    );
  return {
    rubric: script.format,
    scene: script.id,
    lesson,
    parts,
    speed,
    poster: script.thumbnail,
    music: true,
  };
}

export async function renderLibrary(
  options: Options,
): Promise<RenderedLibrary> {
  options.signal.throwIfAborted();
  const script = dossierSchema.parse(options.script);
  const plan = libraryPlan(script);
  if (!options.offline) {
    if (script.sources.some((s) => /simulation locale/i.test(s.context)))
      throw new MediaError(
        "Une simulation locale ne peut pas employer la voix officielle.",
      );
    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Paris",
    }).format(new Date());
    const errors = dossierErrors(script, today);
    if (errors.length) throw new MediaError(errors[0]);
  }
  const poses = await verifyPacoV2(await verifyKit(), options.offline);
  const files = await renderPlan(options, { ...plan, poses });
  const report = await inspectExport(files.mp4, options.signal, true);
  const [min, max] = bounds[script.format];
  if (report.duration < min || report.duration > max)
    throw new MediaError(
      "Durée attendue entre " + min + " et " + max + " secondes.",
    );
  const { shots, cues, proof } = await inspectRender(
    files.manifest,
    files.poster,
    await readFile(files.vtt, "utf8"),
    await readFile(files.srt, "utf8"),
    report,
    options.offline,
    plan,
    options.signal,
    files.mp4,
  );
  const chapters: { title: string; ms: number }[] = [];
  for (const shot of shots) {
    if (shot.chapter && shot.chapter !== chapters.at(-1)?.title)
      chapters.push({
        title: shot.chapter,
        ms: Math.round((shot.first * 1000) / 30),
      });
  }
  const out: RenderedLibrary = {
    master: segment(files.mp4, report, cues),
    poster: files.poster,
    chapters,
    testOnly: options.offline,
    technical: {
      ok: true,
      testOnly: options.offline,
      ...report,
      ...proof,
      appRig: poses ? v2Hash : null,
    },
  };
  if (script.format === "defi") {
    const timer = shots[1];
    const before = cues.filter((c) => c.end <= Math.round(timer.sample / 48));
    const after = cues.filter(
      (c) => c.start >= Math.round(timer.endSample / 48),
    );
    if (
      before.map((c) => c.text).join(" ") !== script.question ||
      after[0]?.text !== "Minute, je balise !" ||
      before.length + after.length !== cues.length
    )
      throw new MediaError("Séparation question et correction impossible.");
    const part = async (
      name: string,
      first: number,
      last: number,
      cues: Caption[],
    ) => {
      const file = resolve(options.dir, name + ".mp4");
      const clip = await extractClip(
        files.mp4,
        file,
        first,
        last,
        options.offline,
        options.signal,
      );
      return segment(file, clip, cues, Math.round((first * 1000) / 30));
    };
    out.question = await part("question", 0, timer.first, before);
    out.question.transcript = script.question;
    out.correction = await part("correction", timer.last, report.frames, after);
  }
  return out;
}
