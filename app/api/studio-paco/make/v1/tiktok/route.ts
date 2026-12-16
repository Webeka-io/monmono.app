import { makeTiktok } from "@/lib/studio/tiktok";
import { creator, tiktokConfig } from "@/lib/studio/tiktok-zernio";

export const runtime = "nodejs";
export async function POST(req: Request) {
  return makeTiktok(req, {
    config:
      new URL(req.url).origin === "https://monmono.app" ? tiktokConfig() : null,
    inspect: creator,
    now: () => new Date(),
  });
}
