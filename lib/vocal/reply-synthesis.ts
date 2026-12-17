import "server-only";
import { ProviderIssue } from "../ai/issues";
import { generateMp3 } from "./synthesis";
import { mockReply } from "./reply-access";
import {
  maxReplyCharacters,
  normalizeReply,
  replyCharacters,
} from "./reply-policy";

// Inspect every frame, not just the first sync word. CBR MPEG-1 Layer III
// has 1,152 samples per frame, at 44,100 Hz and 128 kbit/s here.
export function validReplyAudio(bytes: Uint8Array) {
  if (bytes.length > 1_000_000) return false;
  let offset = 0,
    frames = 0;
  if (bytes[0] === 73 && bytes[1] === 68 && bytes[2] === 51) {
    if (bytes.length < 10 || bytes.subarray(6, 10).some((n) => n > 127))
      return false;
    offset =
      10 +
      bytes.subarray(6, 10).reduce((n, b) => n * 128 + b, 0) +
      (bytes[3] === 4 && bytes[5] & 16 ? 10 : 0);
  }
  while (offset < bytes.length) {
    if (
      bytes[offset] !== 255 ||
      (bytes[offset + 1] & 254) !== 250 ||
      (bytes[offset + 2] & 252) !== 144
    )
      return false;
    offset += 417 + ((bytes[offset + 2] >> 1) & 1);
    frames++;
  }
  const seconds = (frames * 1152) / 44100;
  return offset === bytes.length && seconds >= 0.5 && seconds <= 60;
}

export async function synthesizeReply(
  text: string,
  signal: AbortSignal,
  stillActive: () => Promise<void>,
): Promise<string> {
  const phrase = normalizeReply(text);
  const characters = replyCharacters(phrase);
  signal.throwIfAborted();
  if (!characters || characters > maxReplyCharacters)
    throw new ProviderIssue("configuration");
  await stillActive();
  signal.throwIfAborted();
  if (mockReply()) {
    // Loopback tests only. Five seconds of silence, no real or fallback voice.
    const frame = Buffer.alloc(417);
    frame.set([0xff, 0xfb, 0x90, 0]);
    return Buffer.concat(Array(192).fill(frame)).toString("base64");
  }
  return generateMp3(
    "reply",
    phrase,
    characters,
    AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    validReplyAudio,
  );
}
