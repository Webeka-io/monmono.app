import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
const payload = z.object({
  type: z.literal("post_call_transcription"),
  event_timestamp: z.int().positive(),
  data: z.object({
    agent_id: z.string().min(1),
    conversation_id: z.string().min(1),
    metadata: z.object({
      start_time_unix_secs: z.int().positive(),
      call_duration_secs: z.int().nonnegative(),
      cost: z.int().nonnegative(),
    }),
  }),
});
// A receipt is admissible only for a server-bound agent and conversation.
// This verifier NEVER uses the transcript or converts credits to euros.
export function signedUsage(
  raw: Uint8Array,
  header: string | null,
  secret: string,
  expected: { agentId: string; conversationId: string; created: number },
  now = Date.now(),
) {
  if (
    !header ||
    header.length > 1024 ||
    secret.length < 32 ||
    raw.byteLength > 524288
  )
    return null;
  const fields = header.split(",").map((x) => x.trim());
  const ts = fields.filter((f) => /^t=\d{10}$/.test(f));
  if (ts.length !== 1) return null;
  const stamp = ts[0].slice(2);
  if (Math.abs(now - Number(stamp) * 1000) > 5 * 60 * 1000) return null;
  const expectedSig = createHmac("sha256", secret)
    .update(stamp + ".")
    .update(raw)
    .digest();
  if (
    !fields.some(
      (f) =>
        /^v0=[a-fA-F0-9]{64}$/.test(f) &&
        timingSafeEqual(expectedSig, Buffer.from(f.slice(3), "hex")),
    )
  )
    return null;
  try {
    const { data, event_timestamp } = payload.parse(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)),
    );
    const m = data.metadata;
    if (
      data.agent_id !== expected.agentId ||
      data.conversation_id !== expected.conversationId ||
      m.start_time_unix_secs * 1000 < expected.created - 5000 ||
      event_timestamp > Number(stamp) + 60 ||
      event_timestamp + 60 < m.start_time_unix_secs + m.call_duration_secs
    )
      return null;
    return { seconds: m.call_duration_secs, credits: m.cost };
  } catch {
    return null;
  }
}
