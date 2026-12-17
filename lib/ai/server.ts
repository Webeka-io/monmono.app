import "server-only";
import { identity, readData, sameOrigin } from "@/lib/server";
import {
  AccessError,
  DuplicateUsage,
  Exhausted,
  getPlan,
  reserveUsage,
} from "@/lib/access";
import { Busy, ForgottenTurn, InvalidInput } from "./request";
import { ProviderIssue } from "./issues";

export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export function json(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(data, {
    status,
    headers: { ...privateHeaders, ...headers },
  });
}
export function failure(message: string, status = 503) {
  return json({ error: message }, status);
}

export type Account = NonNullable<Awaited<ReturnType<typeof identity>>>;

export async function consent(account: Account) {
  const snapshot = await readData(account.userId, account.db);
  return snapshot.data.profile.ai ? snapshot : null;
}

export async function authorized(
  req: Request,
  action: (account: Account) => Promise<Response>,
) {
  try {
    if (req.method !== "GET" && !sameOrigin(req))
      return failure("Origine non autorisée.", 403);
    const account = await identity();
    if (!account) return failure("Reconnecte-toi pour continuer.", 401);
    const expected = req.headers.get("x-student");
    if (expected && expected !== account.userId)
      return failure("Le compte actif a changé. Recharge ton espace.", 403);
    return await action(account);
  } catch (error) {
    if (error instanceof ProviderIssue)
      return json(
        {
          error:
            "Paco est temporairement indisponible. Tu peux reprendre plus tard ou continuer sans IA.",
          code: error.code,
        },
        503,
      );
    if (error instanceof DuplicateUsage)
      return json(
        {
          error: error.message,
          code: error.mismatch ? "mismatch" : "duplicate",
        },
        409,
      );
    if (error instanceof Exhausted)
      return json(
        { error: error.message, code: error.code, balance: error.balance },
        429,
        error.retry ? { "Retry-After": String(error.retry) } : {},
      );
    if (error instanceof AccessError)
      return failure(error.message, error.status);
    if (error instanceof InvalidInput)
      return failure("Vérifie le format et la taille de ton envoi.", 400);
    if (error instanceof ForgottenTurn)
      return failure(
        "Ce message a été effacé avec le fil. Recharge la page pour continuer.",
        409,
      );
    if (error instanceof Busy)
      return failure(
        "Cette réponse est déjà en cours. Recharge le fil dans un instant.",
        409,
      );
    return failure(
      "Service indisponible. Tu peux reprendre plus tard ou utiliser le bilan manuel.",
    );
  }
}

export async function reserve(
  userId: string,
  feature: "analysis" | "transcribe" | "chat",
  requestId?: string,
  payload?: string | Uint8Array,
) {
  return reserveUsage(
    userId,
    await getPlan(userId),
    feature,
    requestId,
    payload,
  );
}
