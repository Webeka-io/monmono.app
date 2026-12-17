import { authorize, fail } from "@/lib/studio/admin";
import { StudioError } from "@/lib/studio/db";
import { commandSchema } from "@/lib/studio/commands";
import { snapshot } from "@/lib/studio/snapshot";
import { execute } from "@/lib/studio/operations";
import { privateHeaders } from "@/app/auth/config";
import { readJson } from "@/lib/ai/request";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(request: Request) {
  try {
    const actor = await authorize(request);
    return Response.json(await snapshot(actor), { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
export async function POST(request: Request) {
  try {
    const actor = await authorize(request);
    if (
      request.headers.get("x-studio-user") !== actor.userId ||
      new URL(request.url).search
    )
      throw new StudioError("Session modifiée. Rechargez le Studio.", 403);
    const cmd = commandSchema.parse(await readJson(request, 300_000));
    const result = await execute(actor, cmd, undefined, request.signal);
    return Response.json(
      { ...result, snapshot: await snapshot(actor) },
      { headers: privateHeaders },
    );
  } catch (error) {
    return fail(error);
  }
}
