import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { isAbsolute, join, resolve, sep } from "node:path";
import { createInterface } from "node:readline";
import { z } from "zod";
import {
  gatewayEvidence,
  gatewayRoute,
  openGateway,
} from "../../lib/ai/gateway";
import { StudioError } from "../../lib/studio/db";
import type { VoiceReservation } from "../budget";
import { normalized } from "../../lib/studio/content";
import { scenes } from "../../lib/studio/planning";
import { manifestHash, v2Hash, pacoVoiceId } from "../../lib/studio/kit";
import type { Content, Rubric } from "../../lib/studio/types";

export const voiceId = pacoVoiceId;
const voiceModel = "eleven_multilingual_v2";
export { manifestHash };
const hash = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
export type RenderOptions = {
  dir: string;
  signal: AbortSignal;
  offline: boolean;
  onProgress?: (pct: number) => Promise<void>;
  charge?: (characters: number, key: string) => Promise<VoiceReservation>;
};
type Options = RenderOptions & { rubric: Rubric; content: Content };
type Phrase = {
  kind: "question" | "reaction" | "answer" | "advice" | "close";
  text: string;
  gesture?: string;
  audio?: string;
};

export async function verifyKit() {
  const root = process.env.PACO_KIT_DIR;
  if (!root || !isAbsolute(root))
    throw Error("PACO_KIT_DIR doit pointer vers le kit privé.");
  const missing = (kitFile: string): never => {
    throw Object.assign(
      Error("Ressource du kit absente ou altérée · " + kitFile),
      { kitFile },
    );
  };
  const kit = await realpath(root).catch(() => missing("manifeste.json"));
  const checkFile = async (relative: string, expected: string) => {
    const path = await realpath(join(kit, relative)).catch(() =>
      missing(relative),
    );
    if (!path.startsWith(kit + sep)) missing(relative);
    const file = await readFile(path).catch(() => missing(relative));
    if (hash(file) !== expected) missing(relative);
    return file;
  };
  const bytes = await checkFile("manifeste.json", manifestHash);
  const files: { path: string; sha256: string }[] = JSON.parse(
    bytes.toString(),
  ).files;
  for (const entry of files) await checkFile(entry.path, entry.sha256);
  return kit;
}

const normalize = (s: string) =>
  s.normalize("NFC").replace(/\s+/gu, " ").trim();
export function planEpisode(rubric: Rubric, c: Content) {
  const trigger = "Minute, je balise !";
  const q = normalize(c.question);
  if (c.voice.trim() !== "Mon Mono - Paco" && c.voice.trim() !== voiceId)
    throw Error("Sélectionne la voix officielle Mon Mono - Paco.");
  if (!q || !c.answer.trim() || !c.explanation.trim())
    throw Error("Complète la question, la réponse et l’explication.");
  const phrase = (kind: Phrase["kind"], text: string): Phrase => ({
    kind,
    text: normalize(text),
  });
  const script = normalize(c.transcript);
  let body = script || [q, c.answer, c.explanation].join(" ");
  if (!body.startsWith(q))
    throw Error("La transcription doit commencer par la question exacte.");
  body = body.slice(q.length).trim();
  if (rubric === "defi")
    body = body.replace(/^minute\s*[,]?\s*je balise\s*!?/iu, "").trim();
  if (/minute je balise/.test(normalized(q + " " + body)))
    throw Error("La réaction de Paco est mal placée.");
  if (!normalized(body).startsWith(normalized(c.answer + " " + c.explanation)))
    throw Error(
      "Mets la transcription à jour avec la réponse et l’explication.",
    );
  const parts: Phrase[] = [];
  if (c.direction) {
    const expected =
      rubric === "defi"
        ? "question reaction answer advice close"
        : "question answer advice close";
    const beats = c.direction.beats;
    if (
      beats.map((b) => b.kind).join(" ") !== expected ||
      beats[0].text !== q ||
      beats.at(-3)?.text !== c.answer ||
      beats.at(-2)?.text !== c.explanation ||
      (rubric === "defi" && beats[1].text !== trigger) ||
      !beats.at(-1)?.text.endsWith("?") ||
      normalize(beats.map((b) => b.text).join(" ")) !== script
    )
      throw Error("Aligne les plans sur les répliques et la transcription.");
    for (const { kind, text, gesture } of beats) {
      const poses =
        kind === "close"
          ? ["complice"]
          : kind === "reaction"
            ? ["volant"]
            : kind === "advice" || (kind === "answer" && rubric === "chiffre")
              ? ["repere"]
              : rubric === "defi"
                ? ["route"]
                : ["conseil", "complice"];
      if (!poses.includes(gesture))
        throw Error("Geste incompatible avec le plan.");
      parts.push({ ...phrase(kind, text), gesture });
    }
  } else {
    const lines = body.split(/(?<=[.!?…])\s+/u).filter(Boolean);
    const last =
      lines.length > 1 && lines.at(-1)?.endsWith("?")
        ? lines.pop()!
        : "Et toi, tu l’avais repéré ?";
    parts.push(phrase("question", q));
    if (rubric === "defi") parts.push(phrase("reaction", trigger));
    if (!lines.length) throw Error("Transcription sans réponse.");
    lines.forEach((text, i) =>
      parts.push(phrase(i ? "advice" : "answer", text)),
    );
    parts.push(phrase("close", last));
  }
  const copy = parts.map((p) => p.text).join(" ");
  if (
    parts.length > 24 ||
    parts.some((p) => p.text.length > 180) ||
    copy.length > 1500 ||
    /[<>]/.test(copy)
  )
    throw Error("Raccourcis le texte ou sépare les phrases.");
  const spoken = normalized(
    [
      copy,
      c.objective,
      c.thumbnail,
      c.sources[0]?.article,
      c.sources[0]?.context,
    ].join(" "),
  );
  if (
    /\bt(?:u)? as vu le piege\b|\bmon ?mono (?:point )?app\b|\bje te balise la route\b/u.test(
      spoken,
    )
  )
    throw Error("Supprime la relance retirée ou la signature en double.");
  const subtitles = normalize(c.subtitles);
  if (subtitles && subtitles !== copy && subtitles !== script)
    throw Error(
      "Aligne les sous-titres sur le texte prononcé ou laisse le champ vide.",
    );
  const scene =
    (Object.keys(scenes) as (keyof typeof scenes)[]).find((id) =>
      [id, scenes[id].split(" · ")[0], scenes[id]].some(
        (value) => normalized(value) === normalized(c.scene),
      ),
    ) ?? null;
  if (rubric === "defi" && !scene)
    throw Error(
      "Choisis un plan contrôlé (ballon, passage piéton, stop ou angle mort).",
    );
  const source = c.sources[0];
  const metrics = rubric === "chiffre" ? source?.figure : undefined;
  const figure =
    metrics?.value ?? c.answer.match(/\d+(?:[,.]\d+)?(?:\s*%)?/)?.[0];
  if (rubric === "chiffre" && !figure)
    throw Error("Indique le chiffre en chiffres dans la réponse.");
  return {
    rubric,
    parts,
    scene,
    figure,
    article: source?.article,
    topic: c.topic,
    music: !/^(?:non|off|sans musique)$/iu.test(c.music.trim()),
    reference: source
      ? [source.article, metrics?.year ?? source.checkedOn?.slice(0, 4)]
          .filter(Boolean)
          .join(" · ")
      : "",
    scope: metrics
      ? [metrics.unit, metrics.scope].join(" · ")
      : source?.context || c.objective,
    poster: c.thumbnail,
  };
}

const takeSchema = z.object({
  audio_base64: z.string().min(128).max(5_000_000),
  alignment: z
    .object({
      characters: z.array(z.string()).min(1),
      character_start_times_seconds: z.array(z.number().nonnegative()),
      character_end_times_seconds: z.array(z.number().nonnegative()),
    })
    .refine(
      (a) =>
        a.characters.length === a.character_start_times_seconds.length &&
        a.characters.length === a.character_end_times_seconds.length &&
        a.character_start_times_seconds.every(
          (n, i) =>
            n <= a.character_end_times_seconds[i] &&
            (!i ||
              (n >= a.character_start_times_seconds[i - 1] &&
                a.character_end_times_seconds[i] >=
                  a.character_end_times_seconds[i - 1])),
        ),
    ),
});

function settings(text: string) {
  return {
    text,
    model_id: voiceModel,
    language_code: "fr",
    voice_settings: {
      stability: 0.46,
      similarity_boost: 0.84,
      style: 0.24,
      use_speaker_boost: true,
    },
  };
}
export function audioKey(text: string) {
  return hash(
    JSON.stringify([manifestHash, voiceId, "mp3_44100_128", settings(text)]),
  );
}

type Env = Record<string, string | undefined>;
export function alignedVoice(env: Env = process.env) {
  if (env.PACO_STUDIO_PROVIDER && env.PACO_STUDIO_PROVIDER !== "gateway")
    throw new StudioError(
      "PACO_STUDIO_PROVIDER ambigu. Retirez l’ancien mode direct.",
      503,
    );
  if (
    env.ELEVENLABS_VOICE_ID !== voiceId ||
    env.PACO_RENDER_OFFLINE !== "false"
  )
    throw new StudioError(
      "Voix officielle ou mode Studio invalide. Aucune substitution.",
    );
  const route = gatewayRoute("alignment", env, "worker");
  if (!route.ok) throw new StudioError(route.reason, 503);
  return route;
}

function isStudioMP3(bytes: Buffer) {
  // ID3v2 (optional), MPEG-1 Layer III, 128 kbit/s, 44.1 kHz.
  let start = 0;
  if (bytes.subarray(0, 3).toString() === "ID3") {
    const size = bytes.subarray(6, 10);
    if (size.some((n) => n > 127)) return false;
    start = 10 + size.reduce((acc, n) => acc * 128 + n, 0);
  }
  for (let i = 0; i < 2; i++) {
    if (
      bytes[start] !== 255 ||
      (bytes[start + 1] & 254) !== 250 ||
      (bytes[start + 2] & 252) !== 144
    )
      return false;
    start += 417 + ((bytes[start + 2] >> 1) & 1);
    if (start > bytes.length) return false;
  }
  return true;
}

export async function prepareVoice(
  part: Phrase,
  options: Pick<Options, "signal" | "charge">,
  cache: string,
  provider: { env: Env; send?: typeof fetch } = { env: process.env },
) {
  const { env, send } = provider;
  options.signal.throwIfAborted();
  const file = join(cache, audioKey(part.text) + ".json");
  try {
    const bytes = await readFile(file, "utf8");
    const take = takeSchema.parse(JSON.parse(bytes));
    if (take.alignment.characters.join("") !== part.text) throw Error();
    return file;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      throw Error("Prise audio en cache invalide.");
  }
  options.signal.throwIfAborted();
  const route = alignedVoice(env);
  if (!options.charge || !part.text.trim() || part.text.length > 1500)
    throw new StudioError(
      "Voix officielle ou budget indisponible. Aucune substitution.",
    );
  const charge = options.charge;
  const signal = AbortSignal.any([options.signal, AbortSignal.timeout(60000)]);
  const attempt: {
    reservation?: VoiceReservation;
    error?: unknown;
    dispatched?: boolean;
  } = {};
  const { gateway, providerOptions } = openGateway("alignment", {
    env,
    context: "worker",
    fetch: send,
    signal,
    async beforeSend() {
      try {
        attempt.reservation = await charge(
          part.text.length,
          audioKey(part.text),
        );
      } catch (error) {
        attempt.error = error;
        throw error;
      }
    },
    onDispatch() {
      attempt.dispatched = true;
    },
    async onGeneration(id) {
      await attempt.reservation?.observe(id);
    },
  });
  const settingsForVoice = settings(part.text).voice_settings;
  // The v4 model has a single doGenerate; there is no SDK retry or fallback.
  const result = await Promise.resolve(
    gateway.speechModel(route.model).doGenerate({
      text: part.text,
      voice: voiceId,
      language: "fr",
      outputFormat: "mp3_44100_128",
      abortSignal: signal,
      providerOptions: {
        ...providerOptions,
        elevenlabs: {
          enableLogging: false,
          withTimestamps: true,
          voiceSettings: {
            stability: settingsForVoice.stability,
            similarityBoost: settingsForVoice.similarity_boost,
            style: settingsForVoice.style,
            useSpeakerBoost: settingsForVoice.use_speaker_boost,
          },
        },
      },
    }),
  ).catch(async (error: unknown) => {
    if (attempt.error) throw attempt.error;
    if (!attempt.dispatched) await attempt.reservation?.finish(0);
    const id = (error as { generationId?: unknown })?.generationId;
    if (attempt.dispatched && typeof id === "string")
      await attempt.reservation?.observe(id);
    throw new StudioError(
      "Synthèse Gateway interrompue. Vérifiez le relevé avant toute reprise.",
    );
  });
  const reservation = attempt.reservation;
  if (!reservation) throw new StudioError("Réservation Studio absente.");
  const id = result.providerMetadata?.gateway?.generationId;
  if (typeof id === "string") await reservation.observe(id);
  await reservation.finish(1);
  signal.throwIfAborted();
  const meta = result.providerMetadata?.elevenlabs;
  const alignment = meta?.alignment;
  if (
    gatewayEvidence(result.providerMetadata, route).unexpected ||
    result.audio.length > 5_000_000 ||
    result.warnings.length ||
    (meta?.voiceId != null && meta.voiceId !== voiceId) ||
    meta?.outputFormat !== "mp3_44100_128" ||
    !alignment ||
    typeof alignment !== "object" ||
    !("characters" in alignment)
  )
    throw new StudioError("Prise sans alignement ou format Gateway conforme.");
  const bytes =
    typeof result.audio === "string"
      ? Buffer.from(result.audio, "base64")
      : Buffer.from(result.audio);
  const take = takeSchema.safeParse({
    audio_base64: bytes.toString("base64"),
    alignment: {
      characters: alignment.characters,
      character_start_times_seconds: alignment.characterStartTimesSeconds,
      character_end_times_seconds: alignment.characterEndTimesSeconds,
    },
  });
  if (
    !isStudioMP3(bytes) ||
    !take.success ||
    take.data.alignment.characters.join("") !== part.text
  )
    throw new StudioError("Prise sans alignement ou MP3 exploitable.");
  const temp = join(cache, randomUUID() + ".partial");
  await writeFile(temp, JSON.stringify(take.data), { flag: "wx", mode: 0o600 });
  await rename(temp, file);
  await reservation.valid();
  return file;
}

export async function renderEpisode(options: Options) {
  const { rubric, content, signal, offline } = options;
  signal.throwIfAborted();
  if (!offline && /\bsimulation locale\b/.test(normalized(content.visuals)))
    throw Error(
      "Une simulation locale ne peut pas employer la voix officielle.",
    );
  const plan = planEpisode(rubric, content);
  return renderPlan(options, plan);
}

export async function renderPlan(
  options: RenderOptions,
  plan: {
    parts: Phrase[];
    poster: string;
    rubric: string;
    scene: string | null;
    music: boolean;
    lesson?: number;
    poses?: Record<string, string>;
    speed?: number;
  },
) {
  const { dir, signal, onProgress, offline } = options;
  signal.throwIfAborted();
  if (
    offline &&
    (process.env.SUPABASE_ENV !== "local" ||
      process.env.NODE_ENV === "production" ||
      process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.PACO_PUBLISH_ENABLED === "true" ||
      process.env.PACO_TIKTOK_ENABLED === "true")
  )
    throw Error("Rendu test réservé au poste local.");
  if (plan.poster.trim().length > 52)
    throw Error("Raccourcis le titre de la miniature à 52 caractères.");
  const kit = await verifyKit();
  const folder = resolve(dir);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  let frameCache: string | undefined;
  if (!offline) {
    const cache = process.env.PACO_CACHE_DIR;
    if (
      !cache ||
      !isAbsolute(cache) ||
      resolve(cache) === process.cwd() ||
      resolve(cache).startsWith(process.cwd() + sep)
    )
      throw Error("PACO_CACHE_DIR privé et persistant requis.");
    await mkdir(cache, { recursive: true, mode: 0o700 });
    const root = await realpath(cache);
    if (root === process.cwd() || root.startsWith(process.cwd() + sep))
      throw Error("PACO_CACHE_DIR privé et persistant requis.");
    if (plan.lesson) {
      frameCache = join(root, "images-v1");
      await mkdir(frameCache, { recursive: true, mode: 0o700 });
      if ((await realpath(frameCache)) !== frameCache)
        throw Error("PACO_CACHE_DIR doit contenir le cache d’images privé.");
    }
    for (const [i, part] of plan.parts.entries()) {
      part.audio = await prepareVoice(part, options, root);
      await onProgress?.(Math.round((20 * (i + 1)) / plan.parts.length));
    }
  }
  await writeFile(
    join(folder, "plan.json"),
    JSON.stringify({
      ...plan,
      offline,
      manifestHash,
      frameCache,
      rigHash: plan.poses ? v2Hash : undefined,
    }),
    { mode: 0o600, flag: "wx" },
  );
  signal.throwIfAborted();
  const script = resolve("worker/engine/render.py");
  const child = spawn(
    process.env.PACO_PYTHON || "python3",
    ["-B", script, kit, folder],
    {
      signal,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        NODE_ENV: process.env.NODE_ENV,
        PATH: process.env.PATH,
        OPENBLAS_NUM_THREADS: "1",
        LANG: "C.UTF-8",
      },
    },
  );
  let code = "";
  child.stderr.on("data", (chunk) => {
    code = (code + chunk).slice(-180);
  });
  const finished = new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  const updates = (async () => {
    for await (const line of createInterface({ input: child.stdout })) {
      if (/^\d{1,3}$/.test(line)) await onProgress?.(Number(line));
    }
  })();
  try {
    const [status] = await Promise.all([finished, updates]);
    if (status !== 0)
      throw Error(
        /episode_duration/.test(code)
          ? "Épisode trop long. Raccourcis les répliques."
          : /illegible_text/.test(code)
            ? "Texte illisible sur mobile. Raccourcis les répliques ou le cartouche de référence."
            : "Rendu interrompu. Vérifie les dépendances Python, le kit et le texte.",
      );
  } catch (e) {
    child.kill();
    throw e;
  }
  return {
    mp4: join(folder, "episode.mp4"),
    poster: join(folder, "poster.jpg"),
    srt: join(folder, "episode.srt"),
    vtt: join(folder, "episode.vtt"),
    manifest: join(folder, "manifest.json"),
    offline,
  };
}
