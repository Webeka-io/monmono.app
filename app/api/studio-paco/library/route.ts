import { authorize, fail } from "@/lib/studio/admin";
import { StudioError } from "@/lib/studio/db";
import { privateHeaders } from "@/app/auth/config";
import { readJson } from "@/lib/ai/request";
import { administer, libraryCommand } from "@/lib/library/admin";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    return Response.json((await administer(userId)).snapshot, {
      headers: privateHeaders,
    });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    if (req.headers.get("x-studio-user") !== userId || new URL(req.url).search)
      throw new StudioError("Session modifiée. Rechargez la page.", 403);
    const result = await administer(
      userId,
      libraryCommand.parse(await readJson(req, 16384)),
    );
    return Response.json(result, { headers: privateHeaders });
  } catch (e) {
    return fail(e);
  }
}
