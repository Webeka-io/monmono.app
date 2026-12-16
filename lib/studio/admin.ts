import { identity, sameOrigin } from "@/lib/server";
import { privateHeaders } from "@/app/auth/config";
import { transaction, StudioError, rateLimit } from "./db";
import type { Role } from "./types";
import { InvalidInput } from "@/lib/ai/request";
import { ZodError } from "zod";

export type Member = { userId: string; role: Role };
export async function authorize(
  req?: Request,
  adminOnly = false,
): Promise<Member> {
  if (req && req.method !== "GET" && !sameOrigin(req))
    throw new StudioError("Origine refusée.", 403);
  const account = await identity();
  if (!account)
    throw new StudioError("Connectez-vous pour accéder au Studio.", 401);
  const { userId } = account;
  const role = await transaction(
    async (db) =>
      (
        await db.query(
          "select role from studio.studio_members where user_id=$1",
          [userId],
        )
      ).rows[0]?.role,
  );
  if (!role || (adminOnly && role !== "admin"))
    throw new StudioError("Un accès au Studio est nécessaire.", 403);
  if (req) await rateLimit("studio:" + userId, 180, "admin");
  return { userId, role };
}
export function fail(error: unknown): Response {
  let issue = new StudioError(
    "Service indisponible. Vérifiez la configuration du Studio.",
    503,
  );
  if (error instanceof StudioError) issue = error;
  else if (
    error instanceof InvalidInput ||
    error instanceof ZodError ||
    error instanceof SyntaxError
  )
    issue = new StudioError("Format invalide. Vérifiez les champs demandés.");
  else if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "23505"
  )
    issue = new StudioError(
      "Élément déjà présent ou créneau occupé. Actualisez le Studio.",
      409,
    );
  return Response.json(
    { error: issue.message },
    { status: issue.status, headers: privateHeaders },
  );
}
