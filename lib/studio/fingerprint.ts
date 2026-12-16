import { createHash } from "node:crypto";
import type { Content } from "./types";
// PostgreSQL jsonb ne conserve pas l’ordre des clés d’origine.
export function fingerprint(content: Content): string {
  return createHash("sha256")
    .update(
      JSON.stringify(content, (_key, value) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map((key) => [key, value[key]]),
            )
          : value,
      ),
    )
    .digest("hex");
}
