import { confirmRegistration, accountChange } from "@/lib/marketing/proof";
import { bindGuestIntent } from "@/lib/billing/intent";
import { reconcileInstallation } from "@/lib/push/preferences";
import { type NextRequest } from "next/server";
import { configured, sessionClient } from "@/lib/server";
import { internalPath, privateHeaders } from "../config";
import { beginRecovery, endRecovery } from "../recovery";

export async function GET(request: NextRequest) {
  if (!configured()) {
    return new Response("Connexion indisponible.", {
      status: 503,
      headers: privateHeaders,
    });
  }
  const url = request.nextUrl;
  function redirect(path: string) {
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: path },
    });
  }
  const code = url.searchParams.get("code");
  const next = internalPath(url.searchParams.get("next"));
  if (code && code.length < 1024) {
    const db = await sessionClient(true);
    const flowId = url.searchParams.get("sb_flow_id") ?? undefined;
    const { data, error } = await db.auth.exchangeCodeForSession(code, {
      flowId,
    });
    if (!error && data.user) {
      await reconcileInstallation(data.user.id);
      if ("redirectType" in data && data.redirectType === "recovery") {
        await beginRecovery(data.user.id);
        return redirect("/auth/nouveau");
      }
      await endRecovery();
      await bindGuestIntent(data.user.id, next);
      await accountChange(data.user.id);
      await confirmRegistration(data.user.id);
      return redirect(next);
    }
  }
  // With PKCE, confirmation on another device can validate the address but
  // cannot open this session. A normal password sign-in remains possible.
  return redirect("/connexion?notice=lien&next=" + encodeURIComponent(next));
}
