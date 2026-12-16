import { makeClaim } from "@/lib/studio/make-claim";
import { live } from "@/lib/studio/db";
import { tiktokCandidate } from "@/lib/studio/tiktok";
import { storageReady, signExport, exportExists } from "@/lib/studio/storage";

export const runtime = "nodejs";
export const maxDuration = 35;

export async function POST(request: Request) {
  return makeClaim(request, {
    isLive: () =>
      live() && new URL(request.url).origin === "https://monmono.app",
    now: () => new Date(),
    origin: process.env.NEXT_PUBLIC_SUPABASE_URL,
    tiktokCandidate,
    storageReady,
    signExport,
    exportExists,
  });
}
