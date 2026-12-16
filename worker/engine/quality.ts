import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { MediaError, type inspectExport } from "../video";
import { manifestHash, voiceId } from "./index";

const manifest = z.object({
  format: z.literal("paco.render.v1"),
  fps: z.literal(30),
  rate: z.literal(48000),
  offline: z.boolean(),
  voice: z.string(),
  kit: z.literal(manifestHash),
  scene: z.string().nullable(),
  minimumFontPx: z.int().min(30),
  outro: z.object({
    file: z.literal("Mon-Mono-Outro-v2.mp4"),
    first: z.int(),
    last: z.int(),
  }),
  shots: z
    .array(
      z.object({
        first: z.int(),
        last: z.int(),
        sample: z.int(),
        endSample: z.int(),
        kind: z.string(),
        text: z.string(),
        gesture: z.string().nullish(),
        chapter: z.string().nullish(),
        reused: z.boolean().optional(),
        marks: z.array(z.tuple([z.number(), z.string()])),
      }),
    )
    .min(3),
});

export type Caption = { start: number; end: number; text: string };
const time = (ms: number) => new Date(ms).toISOString().slice(11, 23);
export function captions(
  cues: Caption[],
  format: "vtt" | "srt" = "vtt",
  base = 0,
) {
  const blocks = cues.map((cue, i) => {
    const times = time(cue.start - base) + " --> " + time(cue.end - base);
    return (
      (format === "vtt" ? times : i + 1 + "\n" + times.replaceAll(".", ",")) +
      "\n" +
      cue.text
    );
  });
  return (format === "vtt" ? "WEBVTT\n\n" : "") + blocks.join("\n\n") + "\n";
}
function check(value: unknown): asserts value {
  if (!value)
    throw new MediaError(
      "Contrôle du montage, des voix ou des sous-titres en échec.",
    );
}

const digest = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

// Verify the encoded picture at cuts, independently of the timeline and
// subtitle files. Compare all 138 outro frames to the verified kit at a low
// resolution so AVC quantization or a second social encode is tolerated.
const pixels = 27 * 48;
async function samples(file: string, filter: string, signal: AbortSignal) {
  const { stdout } = await promisify(execFile)(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-xerror",
      "-threads",
      "2",
      "-filter_threads",
      "1",
      "-protocol_whitelist",
      "file",
      "-f",
      "mov",
      "-i",
      file,
      "-an",
      "-vf",
      filter + "scale=27:48:flags=area,format=gray",
      "-fps_mode",
      "passthrough",
      "-f",
      "rawvideo",
      "-",
    ],
    {
      encoding: "buffer",
      env: { PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV },
      signal,
      timeout: 180000,
      maxBuffer: 2_000_000,
    },
  );
  return stdout;
}

export async function inspectPictures(
  mp4: string,
  shots: { first: number; last: number }[],
  signal: AbortSignal,
) {
  const kit = process.env.PACO_KIT_DIR;
  check(kit);
  const end = shots.at(-1)?.last;
  check(end);
  const points = new Set<number>();
  for (const { first, last } of shots) {
    points.add(first);
    points.add(Math.min(first + 5, last - 1));
    points.add(Math.floor((first + last) / 2));
    points.add(last - 1);
  }
  const expression = [...points].map((n) => "eq(n\\," + n + ")").join("+");
  const picture = await samples(
    mp4,
    "select=" + expression + "+gte(n\\," + end + "),",
    signal,
  );
  const outro = await samples(join(kit, "Mon-Mono-Outro-v2.mp4"), "", signal);
  check(
    outro.length === 138 * pixels &&
      picture.length === points.size * pixels + outro.length,
  );
  const body = picture.subarray(0, points.size * pixels);
  for (let i = 0; i < body.length; i += pixels) {
    const frame = body.subarray(i, i + pixels);
    check(Math.max(...frame) - Math.min(...frame) >= 60);
  }
  const tail = picture.subarray(body.length);
  let worst = 0;
  for (let i = 0; i < tail.length; i += pixels) {
    let delta = 0;
    for (let j = i; j < i + pixels; j++) delta += Math.abs(tail[j] - outro[j]);
    worst = Math.max(worst, delta / pixels);
  }
  // Limit mean luma difference per frame to just over 3% of full range.
  // RGB conversion and re-encoding affect the first transition most.
  check(worst <= 8);
  return {
    sampledFrames: points.size,
    pictureSha256: digest(body),
    outroMaxLumaDelta: Math.round(worst * 100) / 100,
  };
}

export async function inspectRender(
  file: string,
  poster: string,
  vtt: string,
  srt: string,
  report: Awaited<ReturnType<typeof inspectExport>>,
  offline: boolean,
  plan: {
    rubric: string;
    scene: string | null;
    parts: { kind: string; text: string; gesture?: string; chapter?: string }[];
  },
  signal: AbortSignal,
  mp4: string,
) {
  const raw = await readFile(file, "utf8");
  const parsed = manifest.safeParse(JSON.parse(raw));
  check(parsed.success);
  const { shots, outro, minimumFontPx, scene, voice } = parsed.data;
  check(
    offline === parsed.data.offline &&
      offline === report.marked &&
      scene === plan.scene &&
      voice === (offline ? "eSpeak NG · test uniquement" : "Mon Mono - Paco"),
  );
  check(
    outro.last === report.frames &&
      outro.last - outro.first === 138 &&
      shots.at(-1)?.last === outro.first &&
      shots.at(-1)?.kind === "close",
  );
  const cues = vtt
    .trim()
    .split("\n\n")
    .slice(1)
    .map((block) => {
      const [stamp, text] = block.split("\n");
      const [start, end] = stamp
        .split(" --> ")
        .map((t) => Date.parse("1970-01-01T" + t + "Z"));
      check(
        text && end > start && start >= 0 && end <= report.duration * 1000 + 1,
      );
      return { start, end, text };
    });
  check(
    captions(cues) === vtt &&
      captions(cues, "srt") === srt &&
      cues.every((cue, i) => !i || cues[i - 1].end <= cue.start),
  );
  let frame = 0,
    part = 0,
    cue = 0;
  const challenge = plan.rubric === "defi";
  for (const shot of shots) {
    check(
      shot.first === frame &&
        shot.last > frame &&
        shot.sample >= frame * 1600 &&
        shot.endSample <= shot.last * 1600 &&
        shot.endSample > shot.sample,
    );
    frame = shot.last;
    if (shot.kind === "countdown") {
      check(
        challenge &&
          shot === shots[1] &&
          shot.last - shot.first === 120 &&
          shot.sample === shots[0].endSample &&
          shots[2].sample - shot.sample === 192000 &&
          shots[2].text === "Minute, je balise !",
      );
      continue;
    }
    const expected = plan.parts[part++];
    check(
      shot.text === expected?.text &&
        shot.kind === expected.kind &&
        (shot.gesture ?? undefined) === expected.gesture &&
        (shot.chapter ?? undefined) === expected.chapter,
    );
    check(
      shot.marks.length > 0 &&
        shot.marks.every(
          ([t], i) =>
            t >= 0 &&
            t * 48000 <= shot.endSample - shot.sample + 3 &&
            (!i || t >= shot.marks[i - 1][0]),
        ),
    );
    let text = "";
    check(Math.abs(cues[cue]?.start - shot.sample / 48) <= 1);
    while (cues[cue]?.end <= shot.endSample / 48 + 1)
      text += cues[cue++].text + " ";
    check(
      text.trim() === shot.text &&
        Math.abs(cues[cue - 1]?.end - shot.endSample / 48) <= 1,
    );
  }
  check(
    part === plan.parts.length &&
      challenge === (shots[1]?.kind === "countdown") &&
      cues.length === cue + 2 &&
      cues[cue].start >= (outro.first * 1000) / 30 &&
      cues[cue].text === "Rendez-vous sur monmono.app !" &&
      cues[cue + 1].text === "Je te balise la route jusqu’au permis !" &&
      vtt.match(/monmono\.app/gi)?.length === 1,
  );
  const jpeg = await readFile(poster);
  check(jpeg.length > 10000 && jpeg.length < 5_000_000);
  // Require a decodable, full-height thumbnail with actual contrast.
  const { stdout } = await promisify(execFile)(
    "ffmpeg",
    [
      "-v",
      "error",
      "-nostdin",
      "-xerror",
      "-threads",
      "1",
      "-protocol_whitelist",
      "file",
      "-f",
      "image2",
      "-pattern_type",
      "none",
      "-c:v",
      "mjpeg",
      "-i",
      poster,
      "-vf",
      "select=eq(iw\\,1080)*eq(ih\\,1920),scale=32:56,format=gray",
      "-frames:v",
      "1",
      "-f",
      "rawvideo",
      "-",
    ],
    {
      encoding: "buffer",
      env: { PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV },
      signal,
      timeout: 10000,
    },
  );
  check(
    stdout.length === 32 * 56 &&
      Math.max(...stdout) - Math.min(...stdout) > 120,
  );
  return {
    cues,
    shots,
    proof: {
      ...(await inspectPictures(mp4, shots, signal)),
      kit: manifestHash,
      scene,
      voice,
      voiceId: offline ? null : voiceId,
      minimumFontPx,
      posterSha256: digest(jpeg),
      timelineSha256: digest(raw),
      vttSha256: digest(vtt),
      srtSha256: digest(srt),
      countdownFrames: challenge ? 120 : 0,
      outroFrames: 138,
      captionCount: cues.length,
      reusedShots: shots.filter((s) => s.reused).length,
    },
  };
}
