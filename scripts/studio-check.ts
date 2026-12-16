import {
  checkStudioAccess,
  connectionIssue,
} from "../lib/studio/connection-check";
import { closeStudioPools } from "../lib/studio/db";

// Report Studio availability without blocking a deployment of the student app.
async function check() {
  if (process.env.VERCEL_ENV !== "production") return;
  try {
    const ready = await checkStudioAccess();
    console.log("STUDIO_DB_CHECK", ready ? "OK" : "NO_ADMIN");
  } catch (error) {
    console.warn("STUDIO_DB_CHECK", connectionIssue(error));
  } finally {
    await closeStudioPools();
  }
}

void check();
