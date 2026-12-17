import { makeOrigin } from "@/lib/studio/make-http";
import { makeTiktok } from "@/lib/studio/tiktok";
import { creator, tiktokConfig } from "@/lib/studio/tiktok-zernio";

export const runtime = "nodejs";
export async function POST(req: Request) {
  return makeTiktok(req, {
    config: makeOrigin(req) ? tiktokConfig() : null,
    inspect: creator,
    now: () => new Date(),
  });
}
