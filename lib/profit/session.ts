import { sameOrigin } from "@/app/auth/config";
import { legacySchema } from "@/lib/billing/policy";
import { StudioError } from "@/lib/studio/db";

// Same-origin GET requests may omit Origin. When supplied it must match
// the application, and all per-learner requests must bind the live session.
export function checkProfitSession(
  req: Request,
  userId: string,
  required: boolean,
) {
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (req.headers.has("origin") && !sameOrigin(req)) ||
    ((required || req.headers.has("x-studio-user")) &&
      req.headers.get("x-studio-user") !== userId)
  )
    throw new StudioError("Session modifiée. Rechargez le tableau.", 403);
  if (legacySchema())
    throw new StudioError("Tableau en attente de mise à jour.", 503);
}

export function requireProfitSources(failures: readonly string[]) {
  if (failures.length)
    throw new StudioError(
      "Données indisponibles. Totaux et export suspendus.",
      503,
    );
}
