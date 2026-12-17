import { makeOrigin } from "@/lib/studio/make-http";
import { makeClaim } from "@/lib/studio/make-claim";
import { live } from "@/lib/studio/db";
import { tiktokCandidate } from "@/lib/studio/tiktok";
import { storageReady, signExport, exportExists } from "@/lib/studio/storage";

export const runtime = "nodejs";
export const maxDuration = 35;

export async function POST(request: Request) {
  return makeClaim(request, {
    isLive: () => live() && makeOrigin(request),
    now: () => new Date(),
    origin: process.env.NEXT_PUBLIC_SUPABASE_URL,
    tiktokCandidate,
    storageReady,
    signExport,
    exportExists,
  });
}
