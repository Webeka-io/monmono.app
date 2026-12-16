import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { isAbsolute, join, resolve, sep } from "node:path";
import { createInterface } from "node:readline";
import { z } from "zod";
import { normalized } from "../../lib/studio/content";
import { scenes } from "../../lib/studio/planning";
import type { Content, Rubric } from "../../lib/studio/types";

const voiceId = "2obo5BDZJao0uNveDo1G";
const manifestHash =
  "26165da82057a5548006e0782f6de2e2b156f1f7dfd07b7f5daddddc3184587c";
const hash = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
type Options = {
  rubric: Rubric;
  content: Content;
  dir: string;
  signal: AbortSignal;
  offline: boolean;
  onProgress?: (pct: number) => Promise<void>;
  charge?: (characters: number) => Promise<void>;
};
type Phrase = {
  kind: "question" | "reaction" | "answer" | "advice" | "close";
  text: string;
  audio?: string;
};

async function verifyKit() {
  const root = process.env.PACO_KIT_DIR;
  if (!root || !isAbsolute(root))
    throw Error("PACO_KIT_DIR doit pointer vers le kit privé.");
  const kit = await realpath(root);
  const bytes = await readFile(join(kit, "manifeste.json"));
  if (hash(bytes) !== manifestHash) throw Error("Kit de production inconnu.");
  const files: { path: string; sha256: string }[] = JSON.parse(
    bytes.toString(),
  ).files;
  for (const entry of files) {
    const path = await realpath(join(kit, entry.path));
    if (
      !path.startsWith(kit + sep) ||
      hash(await readFile(path)) !== entry.sha256
    )
      throw Error("Ressource du kit absente ou altérée.");
  }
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
  const lines = body.split(/(?<=[.!?…])\s+/u).filter(Boolean);
  const last =
    lines.length > 1 && lines.at(-1)?.endsWith("?")
      ? lines.pop()!
      : "Et toi, tu l’avais repéré ?";
  const parts: Phrase[] = [phrase("question", q)];
  if (rubric === "defi") parts.push(phrase("reaction", trigger));
  if (!lines.length) throw Error("Transcription sans réponse.");
  lines.forEach((text, i) => parts.push(phrase(i ? "advice" : "answer", text)));
  parts.push(phrase("close", last));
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
  const figure = c.answer.match(/\d+(?:[,.]\d+)?(?:\s*%)?/)?.[0];
  if (rubric === "chiffre" && !figure)
    throw Error("Indique le chiffre en chiffres dans la réponse.");
  return {
    rubric,
    parts,
    scene,
    figure,
    topic: c.topic,
    music: !/^(?:non|off|sans musique)$/iu.test(c.music.trim()),
    reference: source
      ? [source.article, source.checkedOn?.slice(0, 4)]
          .filter(Boolean)
          .join(" · ")
      : "",
    scope: source?.context || c.objective,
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
            (!i || n >= a.character_start_times_seconds[i - 1]),
        ),
    ),
});

function settings(text: string) {
  return {
    text,
    model_id: "eleven_multilingual_v2",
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
export async function prepareVoice(
  part: Phrase,
  options: Pick<Options, "signal" | "charge">,
  cache: string,
  provider = {
    key: process.env.ELEVENLABS_API_KEY,
    id: process.env.ELEVENLABS_VOICE_ID,
    send: fetch,
  },
) {
  const { key, id, send } = provider;
  options.signal.throwIfAborted();
  if (!key || id !== voiceId || !options.charge)
    throw Error("Voix officielle ou budget indisponible. Aucune substitution.");
  const file = join(cache, audioKey(part.text) + ".json");
  try {
    const bytes = await readFile(file, "utf8");
    takeSchema.parse(JSON.parse(bytes));
    return file;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      throw Error("Prise audio en cache invalide.");
  }
  options.signal.throwIfAborted();
  await options.charge(part.text.length);
  options.signal.throwIfAborted();
  const response = await send(
    "https://api.elevenlabs.io/v1/text-to-speech/" +
      voiceId +
      "/with-timestamps?output_format=mp3_44100_128",
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      signal: AbortSignal.any([options.signal, AbortSignal.timeout(60000)]),
      cache: "no-store",
      redirect: "error",
      body: JSON.stringify(settings(part.text)),
    },
  );
  if (!response.ok)
    throw Error(
      "ElevenLabs indisponible (" +
        response.status +
        "). Vérifie la voix et le quota.",
    );
  const take = takeSchema.safeParse(await response.json());
  if (!take.success) throw Error("Prise sans alignement exploitable.");
  const temp = join(cache, randomUUID() + ".partial");
  await writeFile(temp, JSON.stringify(take.data), { flag: "wx", mode: 0o600 });
  await rename(temp, file);
  return file;
}

export async function renderEpisode(options: Options) {
  const { dir, rubric, content, signal, onProgress, offline } = options;
  signal.throwIfAborted();
  if (
    offline &&
    (process.env.SUPABASE_ENV !== "local" ||
      process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.PACO_PUBLISH_ENABLED === "true")
  )
    throw Error("Rendu test réservé au poste local.");
  if (!offline && /\bsimulation locale\b/.test(normalized(content.visuals)))
    throw Error(
      "Une simulation locale ne peut pas employer la voix officielle.",
    );
  const plan = planEpisode(rubric, content);
  const kit = await verifyKit();
  const folder = resolve(dir);
  const cache = resolve(process.env.PACO_CACHE_DIR || join(folder, "voices"));
  await mkdir(folder, { recursive: true, mode: 0o700 });
  if (!offline) {
    await mkdir(cache, { recursive: true, mode: 0o700 });
    for (const [i, part] of plan.parts.entries()) {
      part.audio = await prepareVoice(part, options, cache);
      await onProgress?.(Math.round((20 * (i + 1)) / plan.parts.length));
    }
  }
  await writeFile(
    join(folder, "plan.json"),
    JSON.stringify({ ...plan, offline, manifestHash }),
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
