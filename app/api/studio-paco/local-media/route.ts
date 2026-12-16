import { authorize, fail } from "@/lib/studio/admin";
import { localMedia, localStorageEnabled } from "@/lib/studio/storage";

export const runtime = "nodejs";

async function serve(req: Request) {
  if (!localStorageEnabled())
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  try {
    await authorize(
      req.method === "HEAD"
        ? new Request(req.url, { headers: req.headers })
        : req,
    );
    return await localMedia(req);
  } catch (error) {
    return fail(error);
  }
}

export { serve as GET, serve as PUT, serve as HEAD };
