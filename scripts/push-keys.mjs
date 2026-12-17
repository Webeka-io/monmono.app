import { generateVAPIDKeys } from "web-push";
import { randomBytes } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Run manually in a private local terminal. Keep stdout and shell history free
// of secrets, never overwrite a configured environment or an existing file.
const keys = generateVAPIDKeys();
const dir = await mkdtemp(join(tmpdir(), "monmono-push-"));
const file = join(dir, "variables");
await writeFile(
  file,
  [
    "VAPID_PUBLIC_KEY=" + keys.publicKey,
    "VAPID_PRIVATE_KEY=" + keys.privateKey,
    "PACO_PUSH_CRON_SECRET=" + randomBytes(32).toString("base64url"),
    "",
  ].join("\n"),
  { mode: 0o600, flag: "wx" },
);
console.log(
  "Variables à transférer dans le coffre de cet environnement depuis",
  file,
);
