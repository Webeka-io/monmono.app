import { capture, accountChange } from "@/lib/marketing/proof";
import { bindGuestIntent } from "@/lib/billing/intent";
import { reconcileInstallation } from "@/lib/push/preferences";
import { z } from "zod";
import { configured, sameOrigin, sessionClient } from "@/lib/server";
import { internalPath, privateHeaders } from "../config";
import { endRecovery, mayRecover } from "../recovery";

const email = z.string().trim().max(254).email();
const password = z.string().min(8).max(128);
const input = z.discriminatedUnion("mode", [
  z
    .object({ mode: z.literal("signup"), email, password, next: z.string() })
    .strict(),
  z
    .object({ mode: z.literal("login"), email, password, next: z.string() })
    .strict(),
  z.object({ mode: z.literal("forgot"), email }).strict(),
  z.object({ mode: z.literal("reset"), password }).strict(),
]);

type Problem = { status?: number; code?: string };
function failure(message: string, status = 400) {
  return Response.json({ error: message }, { status, headers: privateHeaders });
}

function problem(error: Problem) {
  if (error.status === 429)
    return failure(
      "Trop de tentatives. Patiente un peu avant de réessayer.",
      429,
    );
  if (!error.status || error.status >= 500)
    return failure("Connexion indisponible. Réessaie dans un instant.", 503);
  switch (error.code) {
    case "email_not_confirmed":
      return failure(
        "Confirme ton adresse avec le lien reçu par e-mail avant de te connecter.",
      );
    case "weak_password":
      return failure("Choisis un mot de passe plus solide et unique.");
    case "same_password":
      return failure(
        "Choisis un autre mot de passe que ton mot de passe actuel.",
      );
    case "invalid_credentials":
      return failure("L’adresse e-mail ou le mot de passe ne correspond pas.");
    default:
      return failure(
        "Demande refusée. Vérifie tes informations ou utilise le lien « Mot de passe oublié ».",
      );
  }
}

async function body(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader || request.headers.get("content-type") !== "application/json")
    return null;
  let length = 0;
  let text = "";
  const decoder = new TextDecoder();
  while (true) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(text + decoder.decode());
    length += value.byteLength;
    if (length > 4096) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function POST(request: Request) {
  if (!configured()) return failure("L’espace élève est indisponible.", 503);
  if (!sameOrigin(request))
    return failure("Ouvre ce formulaire depuis Mon Mono.", 403);
  const parsed = input.safeParse(await body(request).catch(() => null));
  if (!parsed.success)
    return failure("Vérifie ton adresse et les informations du formulaire.");
  const params = parsed.data;
  const db = await sessionClient(true);
  const callback = new URL("/auth/callback", request.headers.get("origin")!);
  function success(next?: string) {
    return Response.json({ next }, { headers: privateHeaders });
  }

  if (params.mode === "forgot") {
    const { error } = await db.auth.resetPasswordForEmail(params.email, {
      redirectTo: callback.href,
    });
    if (error) return problem(error);
    return success();
  }
  if (params.mode === "reset") {
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (error || !user || !(await mayRecover(user.id))) {
      return failure(
        "Lien expiré. Demande un nouveau lien de réinitialisation.",
        401,
      );
    }
    const result = await db.auth.updateUser({ password: params.password });
    if (result.error) return problem(result.error);
    await endRecovery();
    return success("/app");
  }

  const next = internalPath(params.next);
  const credentials = { email: params.email, password: params.password };
  callback.searchParams.set("next", next);
  if (params.mode === "signup") {
    const submittedAt = Date.now();
    const result = await db.auth.signUp({
      ...credentials,
      options: { emailRedirectTo: callback.href },
    });
    if (result.error) return problem(result.error);
    // Supabase can return a masked record for an existing email.
    // Only a freshly-created account with an identity is eligible. The
    // private RPC checks Auth creation + confirmation, even after a callback.
    if (
      result.data.user?.identities?.length &&
      Date.parse(result.data.user.created_at) >= submittedAt
    ) {
      await capture(request, result.data.user.id, { action: "register" });
    }
    if (!result.data.session) return success();
    await reconcileInstallation(result.data.session.user.id);
    await bindGuestIntent(result.data.session.user.id, next);
  } else {
    const result = await db.auth.signInWithPassword(credentials);
    if (result.error) return problem(result.error);
    if (result.data.user) {
      await reconcileInstallation(result.data.user.id);
      await bindGuestIntent(result.data.user.id, next);
      await accountChange(result.data.user.id);
    }
  }
  await endRecovery();
  return success(next);
}
