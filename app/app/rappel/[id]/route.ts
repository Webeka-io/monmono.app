import { identity, origin } from "@/lib/server";
import { privateHeaders, internalPath, authConfig } from "@/app/auth/config";
import { openReminder } from "@/lib/push/delivery";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!authConfig())
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: "/connexion" },
    });
  const back = internalPath("/app/rappel/" + id);
  const student = await identity().catch(() => null);
  const path = student
    ? await openReminder(student.userId, id).catch(() => "/app")
    : "/connexion?next=" + encodeURIComponent(back);
  return NextResponse.redirect(new URL(path, origin()), {
    status: 303,
    headers: privateHeaders,
  });
}
