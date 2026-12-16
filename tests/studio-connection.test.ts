import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionIssue } from "@/lib/studio/connection-check";
import { StudioError } from "@/lib/studio/db";

test("Studio · le diagnostic exclut les identifiants et les erreurs brutes", () => {
  const secret = "postgresql://user:password@host/db";
  assert.equal(connectionIssue(new StudioError(secret, 503)), "CONFIG");
  assert.equal(connectionIssue(new Error(secret)), "UNKNOWN");
  assert.equal(
    connectionIssue(Object.assign(new Error(secret), { code: secret })),
    "UNKNOWN",
  );
  for (const code of ["SELF_SIGNED_CERT_IN_CHAIN", "28P01", "42501", "42P01"]) {
    assert.equal(
      connectionIssue(Object.assign(new Error(secret), { code })),
      code,
    );
  }
  assert.equal(
    connectionIssue(new Error("Tenant or user not found " + secret)),
    "POOLER_TENANT",
  );
});
