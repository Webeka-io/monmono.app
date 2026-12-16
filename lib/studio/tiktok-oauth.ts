import { sessionClient } from "@/lib/server";
import { StudioError } from "./db";
import { tokenHash } from "./make-http";

export async function oauthHash(
  state: string,
  userId: string,
  username: string,
  profile: string,
) {
  const client = await sessionClient();
  const { data } = await client.auth.getClaims();
  const session = data?.claims.session_id;
  if (!session || data?.claims.sub !== userId)
    throw new StudioError("Session expirée.", 401);
  return tokenHash(JSON.stringify([state, userId, session, username, profile]));
}
