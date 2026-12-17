import { privateHeaders } from "@/app/auth/config";
import { identity } from "@/lib/server";

// The public document and its RSC payload never read cookies. Only this
// private request may refresh them or expose the verified session state.
export async function GET(request: Request) {
  const connected = !!(await identity().catch(() => null));
  const params = new URL(request.url).searchParams;
  if (params.get("start") === "paco") {
    return new Response(null, {
      status: 303,
      headers: {
        ...privateHeaders,
        Location: connected ? "/app/paco" : "/inscription?next=%2Fapp%2Fpaco",
      },
    });
  }
  if (params.has("result")) {
    // Re-check at the moment of import, even if the status request was
    // delayed or the account changed while the challenge was open.
    return new Response(null, {
      status: 303,
      headers: {
        ...privateHeaders,
        Location: connected ? "/app" : "/inscription",
      },
    });
  }
  return Response.json({ connected }, { headers: privateHeaders });
}
