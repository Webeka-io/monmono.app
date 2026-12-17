import { accountChange } from "@/lib/marketing/proof";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { configured, sameOrigin, sessionClient } from "@/lib/server";
import { detachInstallation } from "@/lib/push/preferences";
import { privateHeaders } from "../config";
import { endRecovery } from "../recovery";

export async function POST(request: Request) {
  if (!configured() || !sameOrigin(request))
    return new Response(null, { status: 403, headers: privateHeaders });
  const db = await sessionClient(true);
  await detachInstallation().catch(() => {});
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) {
    return new Response(
      "Déconnexion impossible pour le moment. Réessaie dans un instant.",
      {
        status: 503,
        headers: privateHeaders,
      },
    );
  }
  await endRecovery();
  await accountChange();
  (await cookies()).delete("mm-premium");
  return NextResponse.redirect(new URL("/", request.headers.get("origin")!), {
    status: 303,
    headers: privateHeaders,
  });
}
