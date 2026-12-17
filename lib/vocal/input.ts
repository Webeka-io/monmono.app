import { z } from "zod";
import { boundedBody, InvalidInput } from "../ai/request";
import { targetSchema } from "./types";

const turnSchema = z.strictObject({
  id: z.uuid(),
  key: z.uuid(),
  target: targetSchema,
  history: z
    .array(
      z.strictObject({
        user: z.string().max(600),
        answer: z.string().max(400),
      }),
    )
    .max(3),
});
export type VoiceTurn = z.infer<typeof turnSchema>;

// Accept only the recorder's fixed header and raw PCM, not auxiliary chunks,
// caller-provided duration, alternate codecs or compressed streams.
async function inspectPcm(file: File) {
  const size = file.size - 44;
  if (
    file.type !== "audio/wav" ||
    size < 8000 ||
    size > 480000 ||
    size % 2 !== 0
  )
    throw new InvalidInput();
  const wav = Buffer.from(await file.arrayBuffer());
  if (
    wav.toString("latin1", 0, 4) !== "RIFF" ||
    wav.readUInt32LE(4) !== size + 36 ||
    wav.toString("latin1", 8, 16) !== "WAVEfmt " ||
    wav.readUInt32LE(16) !== 16 ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== 16000 ||
    wav.readUInt32LE(28) !== 32000 ||
    wav.readUInt16LE(32) !== 2 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.toString("latin1", 36, 40) !== "data" ||
    wav.readUInt32LE(40) !== size
  )
    throw new InvalidInput();
  // Ignore silent input and isolated clicks before reserving STT.
  let voiced = 0;
  for (let i = 44; i < wav.length; i += 2) {
    if (Math.abs(wav.readInt16LE(i)) > 140 && ++voiced >= 320)
      return {
        duration: size / 32000,
        ext: "wav",
        data: file.slice(0, file.size, "audio/wav"),
      };
  }
  return null;
}

export async function voiceInput(req: Request) {
  try {
    const body = await boundedBody(req, 500000, "multipart/form-data");
    const form = await body.formData();
    const keys = [...form.keys()];
    if (
      new Set(keys).size !== keys.length ||
      keys.some((k) => !["id", "key", "target", "history", "file"].includes(k))
    )
      throw new InvalidInput();
    const file = form.get("file");
    if (!(file instanceof File)) throw new InvalidInput();
    const input = turnSchema.parse({
      id: form.get("id"),
      key: form.get("key"),
      target: JSON.parse(String(form.get("target"))),
      history: JSON.parse(String(form.get("history") ?? "[]")),
    });
    return { ...input, audio: await inspectPcm(file) };
  } catch {
    throw new InvalidInput();
  }
}
