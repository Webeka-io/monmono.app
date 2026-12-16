import { createHash } from "node:crypto";
import { accounts, type Content } from "./types";
// PostgreSQL jsonb ne conserve pas l’ordre des clés d’origine.
export function fingerprint(content: Content): string {
  return digest(content);
}

// Separate receipt for a personal review. The queued version and its hash
// remain immutable when the three attestations are given.
export function reviewFingerprint(binding: {
  versionId: string;
  contentHash: string;
  assetId: string;
  sha256: string;
  jobId: string;
  reviewId: string;
  userId: string;
}) {
  return digest({
    ...binding,
    accounts,
    sources: true,
    rights: true,
    youtube: true,
  });
}

function digest(content: unknown): string {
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
