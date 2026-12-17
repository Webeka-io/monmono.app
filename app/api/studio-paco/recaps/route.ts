import { authorize, fail } from "@/lib/studio/admin";
import { previewDirectory, readPreview } from "@/lib/library/recap-preview";
import { privateHeaders } from "@/app/auth/config";
export const runtime = "nodejs";
export async function GET(req: Request) {
  if (!previewDirectory())
    return new Response(null, { status: 404, headers: privateHeaders });
  try {
    await authorize(req, true);
    return await readPreview(req);
  } catch (e) {
    return fail(e);
  }
}
