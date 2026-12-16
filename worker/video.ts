// Adaptation de controle/paco-video.mjs. Traitement hors requête, chemins privés
// générés par le worker, aucun shell, aucune URL ni clé héritée par FFmpeg.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { link, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

const runFile = promisify(execFile);

export class MediaError extends Error {}

function verify(condition: unknown, message: string): asserts condition {
  if (!condition) throw new MediaError(message);
}

async function run(
  command: "ffprobe" | "ffmpeg",
  args: string[],
  signal: AbortSignal,
) {
  try {
    const flags =
      command === "ffmpeg"
        ? ["-xerror", "-nostdin", "-n", "-threads", "2", "-filter_threads", "2"]
        : [];
    const { stdout } = await runFile(
      command,
      [
        "-v",
        "error",
        ...flags,
        "-protocol_whitelist",
        "file",
        "-f",
        "mov",
        ...args,
      ],
      {
        env: { PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV },
        maxBuffer: 6_000_000,
        timeout: 600_000,
        signal,
        killSignal: "SIGKILL",
        encoding: "buffer",
      },
    );
    return stdout;
  } catch (e) {
    signal.throwIfAborted();
    if ((e as NodeJS.ErrnoException).code === "ENOENT")
      throw new MediaError("FFmpeg ou FFprobe indisponible sur le worker.");
    throw new MediaError(
      "Décodage ou encodage impossible. Vérifie le montage MP4 et les pistes.",
    );
  }
}

type Track = {
  codec_type: string;
  codec_name: string;
  width: number;
  height: number;
  sample_aspect_ratio: string;
  field_order: string;
  pix_fmt: string;
  is_avc: string;
  nal_length_size: string;
  profile: string;
  channels: number;
  sample_rate: string;
  bit_rate: string;
  start_time: string;
  duration: string;
  nb_frames: string;
  side_data_list?: { rotation?: number }[];
};

async function info(file: string, signal: AbortSignal, library = false) {
  const fileStat = await stat(file);
  verify(
    fileStat.isFile() && fileStat.size > 0 && fileStat.size <= 95_000_000,
    "Un fichier MP4 de 95 Mo maximum est requis.",
  );
  const {
    streams,
    format,
  }: {
    streams: Track[];
    format: { duration: string; tags?: Record<string, string> };
  } = JSON.parse(
    (
      await run(
        "ffprobe",
        ["-show_streams", "-show_format", "-of", "json", file],
        signal,
      )
    ).toString(),
  );
  const video = streams.find((s) => s.codec_type === "video");
  const audio = streams.find((s) => s.codec_type === "audio");
  verify(
    streams.length === 2 && video && audio,
    "Une piste vidéo et une piste audio requises.",
  );
  verify(
    video.width >= 270 &&
      video.width <= 2160 &&
      video.width * 16 === video.height * 9 &&
      (!video.sample_aspect_ratio || video.sample_aspect_ratio === "1:1") &&
      !video.side_data_list?.some((s) => s.rotation),
    "Vidéo verticale 9:16 sans rotation, pixels carrés, de 270 à 2160 px de large requise.",
  );
  const min = library ? 0.35 : 3,
    max = library ? 180 : 90;
  verify(
    +format.duration >= min &&
      +format.duration <= max &&
      +video.duration >= min &&
      +video.duration <= max,
    library
      ? "Durée de séquence pédagogique hors plage."
      : "Durée hors plage 3–90 s.",
  );
  const start = +video.start_time - +audio.start_time;
  const end = start + +video.duration - +audio.duration;
  verify(
    Math.abs(start) < 0.002 && Math.abs(end) <= 0.034,
    "Décalage des pistes. Corrige le montage source.",
  );
  return {
    video,
    audio,
    duration: +format.duration,
    startDeltaMs: Math.round(start * 1000),
    endDeltaMs: Math.round(end * 1000),
    marked: /PACO_TEST_ONLY|fixture|demo_only/i.test(
      JSON.stringify(format.tags || {}),
    ),
  };
}

function boxes(b: Buffer, start = 0, end = b.length, depth = 0) {
  const types: string[] = [];
  for (let p = start; p < end;) {
    verify(p + 8 <= end && depth < 4, "Boîte MP4 invalide.");
    let n = b.readUInt32BE(p),
      h = 8;
    const type = b.toString("ascii", p + 4, p + 8);
    if (n === 1) {
      verify(p + 16 <= end, "Boîte MP4 tronquée.");
      n = Number(b.readBigUInt64BE(p + 8));
      h = 16;
    }
    if (!n) n = end - p;
    verify(
      n >= h && p + n <= end && type !== "edts",
      "Boîte MP4 invalide ou liste de montage présente.",
    );
    types.push(type);
    if (type === "moov" || type === "trak") boxes(b, p + h, p + n, depth + 1);
    p += n;
  }
  return types;
}

export async function inspectExport(
  file: string,
  signal: AbortSignal,
  library = false,
) {
  const {
    video: v,
    audio: a,
    duration,
    startDeltaMs,
    endDeltaMs,
    marked,
  } = await info(file, signal, library);
  verify(
    v.width === 1080 &&
      v.height === 1920 &&
      v.codec_name === "h264" &&
      v.field_order === "progressive" &&
      v.pix_fmt === "yuv420p" &&
      v.is_avc === "true" &&
      +v.nal_length_size === 4,
    "AVC progressif 1080 × 1920 YUV 4:2:0 requis.",
  );
  verify(
    a.codec_name === "aac" &&
      a.profile === "LC" &&
      a.channels === 2 &&
      +a.sample_rate === 48000 &&
      +a.bit_rate >= (library ? 96000 : 115200) &&
      +a.bit_rate <= (library ? 144000 : 128000),
    "AAC-LC stéréo 48 kHz, cible 128 kbit/s requise. Vérifie le niveau sonore.",
  );
  const b = await readFile(file);
  const atoms = boxes(b);
  verify(
    atoms[0] === "ftyp" &&
      atoms.includes("moov") &&
      atoms.indexOf("moov") < atoms.indexOf("mdat") &&
      !atoms.includes("moof"),
    "MP4 non fragmenté avec faststart attendu.",
  );
  const {
    packets,
  }: {
    packets: { pts_time: string; size: string; pos: string; flags: string }[];
  } = JSON.parse(
    (
      await run(
        "ffprobe",
        [
          "-select_streams",
          "v:0",
          "-show_packets",
          "-show_entries",
          "packet=pts_time,size,pos,flags",
          "-of",
          "json",
          file,
        ],
        signal,
      )
    ).toString(),
  );
  const times = packets.map((p) => +p.pts_time).sort((a, b) => a - b);
  verify(
    times.length === +v.nb_frames &&
      times.every((t, i) => Math.abs(t - i / 30) < 0.0001) &&
      Math.abs(+v.duration - times.length / 30) < 0.001,
    "Cadence 30 i/s constante requise dès 0.",
  );
  let peak = 0,
    lastIDR = 0,
    sum = 0,
    keys = 0;
  verify(packets[0]?.flags.includes("K"), "Première image non clé.");
  for (const [i, p] of packets.entries()) {
    sum += +p.size;
    if (i >= 30) sum -= +packets[i - 30].size;
    peak = Math.max(peak, sum * 8);
    if (library)
      verify(i - lastIDR <= 120, "Accès direct aux chapitres impossible.");
    if (!p.flags.includes("K")) continue;
    keys++;
    let idr = false;
    const end = +p.pos + +p.size;
    for (let j = +p.pos; j < end;) {
      const size = b.readUInt32BE(j);
      verify(size > 0 && j + 4 + size <= end, "NAL invalide.");
      if ((b[j + 4] & 31) === 5) idr = true;
      j += 4 + size;
    }
    // App clips are seekable by chapter. The encoder can insert an extra
    // intra frame directly after a cut. Social exports still require all IDR.
    if (idr) lastIDR = i;
    if (!library || !i)
      verify(idr, "Image clé sans IDR, GOP fermé non confirmé.");
  }
  verify(peak <= 5000000, "Débit vidéo supérieur à 5 Mbit/s sur une seconde.");
  const levels = await run(
    "ffmpeg",
    [
      "-i",
      file,
      "-map",
      "0:v:0",
      "-f",
      "null",
      "-",
      "-map",
      "0:a:0",
      "-ac",
      "1",
      "-ar",
      "12000",
      "-f",
      "s16le",
      "-",
    ],
    signal,
  );
  let energy = 0;
  for (let offset = 0; offset < levels.length; offset += 2)
    energy += Math.pow(levels.readInt16LE(offset) / 32768, 2);
  const rmsDb = 10 * Math.log10(energy / (levels.length / 2));
  verify(
    rmsDb > -48 && Math.abs(levels.length / 24000 - duration) < 0.06,
    "Piste audio muette ou incomplète.",
  );
  return {
    rmsDb: Math.round(rmsDb * 10) / 10,
    marked,
    duration,
    frames: times.length,
    keyframes: keys,
    bytes: b.length,
    videoPeakBps: peak,
    audioBps: +a.bit_rate,
    startDeltaMs,
    endDeltaMs,
    sha256: createHash("sha256").update(b).digest("hex"),
  };
}

// Exact frame and sample ranges. Re-encode independent clips so a question
// never carries a hidden answer GOP, edit list or AAC pre-roll from the replay.
export async function extractClip(
  input: string,
  output: string,
  first: number,
  last: number,
  offline: boolean,
  signal: AbortSignal,
) {
  verify(
    Number.isSafeInteger(first) &&
      Number.isSafeInteger(last) &&
      first >= 0 &&
      last > first,
    "Bornes de séquence invalides.",
  );
  await run(
    "ffmpeg",
    [
      "-i",
      input,
      "-map",
      "0:v:0",
      "-map",
      "0:a:0",
      "-vf",
      `trim=start_frame=${first}:end_frame=${last},setpts=PTS-STARTPTS,fps=30`,
      "-af",
      `atrim=start_sample=${first * 1600}:end_sample=${last * 1600},asetpts=PTS-STARTPTS`,
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      ...(offline ? ["-metadata", "comment=PACO_TEST_ONLY"] : []),
      "-c:v",
      "libx264",
      "-r",
      "30",
      "-fps_mode",
      "cfr",
      "-profile:v",
      "high",
      "-level:v",
      "4.1",
      "-preset",
      "veryfast",
      "-threads",
      "3",
      "-crf",
      "17",
      "-bf",
      "0",
      "-g",
      "60",
      "-flags",
      "+cgop",
      "-x264-params",
      "open-gop=0:force-cfr=1",
      "-maxrate",
      "4000k",
      "-bufsize",
      "630k",
      "-c:a",
      "aac",
      "-b:a",
      "126k",
      "-bsf:a",
      "noise=drop='eq(n,0)'",
      "-use_editlist",
      "0",
      "-movflags",
      "+faststart",
      output,
    ],
    signal,
  );
  const report = await inspectExport(output, signal, true);
  verify(
    report.frames === last - first && report.marked === offline,
    "Séquence ou marquage incomplet.",
  );
  return report;
}

// Masters, coupes historiques, défi public et signature seule, même sans kit monté.
const referenceHashes = new Set([
  "072a1f756ed1834697e36fb53e7d0c8bde3b6e862f36efc6e2186f7ca0395ed8",
  "bc313da95098006145ac1727bf2bfd28fa2438e9cd590cdb98bb5fc3f1c24102",
  "80e060637c2ce8d15ce167712f286110f7b96240beafdb7a7ee6a775641e32f9",
  "e2cadc13615e290d0f9aef8559e936a1120ec93a9b39f83448bce09451b944d3",
  "bb2bf72a649c5cf366827e540df4d636d5c9a811e77006e1bb5bcf424ecb1a26",
  "e22fe1fb443fa5ce6f39c907f710029d6bbdf439424ca487c1915a24fd362777",
]);
// Les dHash de trois images successives tolèrent les réencodages.
const examples = [
  [0x008a83c3a68ec88en, 0x008e83c3a68ec88en, 0x008e8bc3a68ec88en],
  [0x008a83c7e6ced88en, 0x008e83c3e6ced88en, 0x008e83c3e6ced88en],
  [0x8f17570e4b732540n, 0x8f17570e4b732540n, 0x8f1ffe010b732540n],
  [0x8d0b138b87854fc7n, 0x8d0f0b9b83814fc7n, 0x8d0f0f8b93894fc7n],
  [0x8d0b138bcf8d4b47n, 0x8d0f0b9bc3894b47n, 0x8d0f0f8bdb894b47n],
];
export async function referenceMedia(
  file: string,
  sha256: string,
  signal: AbortSignal,
) {
  if (referenceHashes.has(sha256)) return true;
  // Le bandeau « TEST LOCAL » survit à la suppression des métadonnées.
  // Deux trames réduites, échantillonnées au centre du bandeau orange.
  const badge = await run(
    "ffmpeg",
    [
      "-i",
      file,
      "-an",
      "-vf",
      "fps=1,scale=1080:1920,crop=500:64:290:46,scale=32:4:flags=area,format=gray",
      "-frames:v",
      "2",
      "-f",
      "rawvideo",
      "-",
    ],
    signal,
  );
  const center = [
    137, 136, 82, 85, 85, 107, 87, 105, 107, 95, 93, 117, 84, 105, 136, 122, 93,
    96, 100, 89, 89, 104, 102, 70, 94, 92, 101, 107, 78, 80, 137, 137,
  ];
  if (
    badge.length === 256 &&
    [0, 128].every(
      (offset) =>
        center.reduce(
          (delta, value, i) =>
            delta +
            Math.abs(value - badge[offset + 32 + i]) +
            Math.abs(137 - badge[offset + i]),
          0,
        ) <
        64 * 12,
    )
  )
    return true;

  const frames = await run(
    "ffmpeg",
    [
      "-i",
      file,
      "-an",
      "-vf",
      "fps=1,scale=9:8:flags=area,format=gray",
      "-f",
      "rawvideo",
      "-",
    ],
    signal,
  );
  const hashes: bigint[] = [];
  for (let off = 0; off + 72 <= frames.length; off += 72) {
    let h = 0n;
    for (let i = 0; i < 72; i++)
      if (i % 9 !== 8 && frames[off + i] > frames[off + i + 1])
        h |= 1n << BigInt(i - Math.floor(i / 9));
    hashes.push(h);
  }
  const candidates =
    hashes.length <= 5
      ? [
          ...examples,
          [0x4cdc61e0f0d0f000n, 0x4cdc31c8c8eae000n, 0x4ede31f8c8aaf000n],
        ]
      : examples;
  return hashes.some(
    (_, i) =>
      i + 2 < hashes.length &&
      candidates.some((row) =>
        row.every(
          (h, j) =>
            (h ^ hashes[i + j]).toString(2).replaceAll("0", "").length <= 7,
        ),
      ),
  );
}

export async function posterFor(
  input: string,
  output: string,
  signal: AbortSignal,
) {
  await run(
    "ffmpeg",
    [
      "-ss",
      "0.5",
      "-i",
      input,
      "-frames:v",
      "1",
      "-vf",
      "scale=540:960",
      "-q:v",
      "3",
      "-map_metadata",
      "-1",
      output,
    ],
    signal,
  );
}

export async function normalize(
  input: string,
  output: string,
  signal: AbortSignal,
  fixture = false,
) {
  const { video, marked } = await info(input, signal);
  const inputSha256 = createHash("sha256")
    .update(await readFile(input))
    .digest("hex");
  const testOnly =
    fixture || marked || (await referenceMedia(input, inputSha256, signal));
  const temp = await mkdtemp(join(dirname(output), ".paco-"));
  try {
    let rate = 128000,
      sound = "";
    const samples = Math.round(+video.duration * 30) * 1600;
    for (let i = 0; i < 4; i++) {
      sound = join(temp, "a" + i + ".m4a");
      // Une trame de précharge AAC est retirée avant multiplexage.
      await run(
        "ffmpeg",
        [
          "-i",
          input,
          "-map",
          "0:a:0",
          "-af",
          "aresample=48000,apad,atrim=end_sample=" + samples,
          "-c:a",
          "aac",
          "-b:a",
          String(rate),
          "-ar",
          "48000",
          "-ac",
          "2",
          "-bsf:a",
          "noise=drop='eq(n,0)'",
          "-map_metadata",
          "-1",
          "-use_editlist",
          "0",
          sound,
        ],
        signal,
      );
      const measured = +JSON.parse(
        (
          await run("ffprobe", ["-show_streams", "-of", "json", sound], signal)
        ).toString(),
      ).streams[0].bit_rate;
      if (measured <= 128000) break;
      rate = Math.floor((rate * 127000) / measured);
    }
    const result = join(temp, "diffusion.mp4");
    await run(
      "ffmpeg",
      [
        "-i",
        input,
        "-i",
        sound,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-map_metadata",
        "-1",
        "-map_chapters",
        "-1",
        ...(testOnly ? ["-metadata", "comment=PACO_TEST_ONLY"] : []),
        "-vf",
        "fps=30,scale=1080:1920,setsar=1,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "17",
        "-threads",
        "3",
        "-profile:v",
        "high",
        "-level:v",
        "4.1",
        "-bf",
        "0",
        "-g",
        "60",
        "-flags",
        "+cgop",
        "-x264-params",
        "open-gop=0:force-cfr=1",
        "-maxrate",
        "4250k",
        "-bufsize",
        "580k",
        "-c:a",
        "copy",
        "-movflags",
        "+faststart",
        "-use_editlist",
        "0",
        result,
      ],
      signal,
    );
    const report = await inspectExport(result, signal);
    verify(report.frames === samples / 1600, "Durée vidéo modifiée.");
    await link(result, output);
    return { ...report, inputSha256, testOnly };
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
