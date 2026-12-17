import "server-only";

// Keep the retired entry point fail-closed for old importers. A browser cannot
// spend voice credits independently of the server session and its per-turn cap.
export async function conversationToken(): Promise<never> {
  throw Error("VOICE_CLOSED");
}
