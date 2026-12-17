import { pathToFileURL } from "node:url";
import {
  checkStudioAccess,
  connectionIssue,
} from "../lib/studio/connection-check";
import { closeStudioPools } from "../lib/studio/db";

type Env = Record<string, string | undefined>;

// Deploy checks must never contact an inference provider, even for metadata.
// A deployment cannot vouch for a separate worker's credentials or private kit.
export async function videoMetadata(env: Env) {
  if (env.VERCEL_ENV !== "production" || env.PACO_VIDEO_PROBE !== "metadata")
    return null;
  const { gatewayRoute } = await import("../lib/ai/gateway");
  const route = gatewayRoute("studio", env, "app");
  return {
    voice: "WORKER_ONLY",
    astra: route.ok ? "CONFIGURED_UNPROBED" : "BLOCKED",
  };
}

// Report Studio availability without blocking a deployment of the student app.
async function check() {
  if (process.env.VERCEL_ENV !== "production") return;
  try {
    const ready = await checkStudioAccess();
    console.log("STUDIO_DB_CHECK", ready ? "OK" : "NO_ADMIN");
  } catch (error) {
    console.warn("STUDIO_DB_CHECK", connectionIssue(error));
  } finally {
    await closeStudioPools().catch(() =>
      console.warn("STUDIO_DB_CHECK", "CLOSE_FAILED"),
    );
  }
  const result = await videoMetadata(process.env);
  if (result) {
    console.log("STUDIO_VOICE_METADATA", result.voice);
    console.log("STUDIO_ASTRA_GATEWAY", result.astra);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  void check();
