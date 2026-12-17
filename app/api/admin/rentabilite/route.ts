import { authorize, fail } from "@/lib/studio/admin";
import { StudioError } from "@/lib/studio/db";
import { privateHeaders } from "@/app/auth/config";
import { readJson } from "@/lib/ai/request";
import { overview } from "@/lib/profit/admin";
import { parseFilters } from "@/lib/profit/calendar";
import { exportCSV } from "@/lib/profit/export";
import { commands } from "@/lib/profit/journal";
import { writeRecords } from "@/lib/profit/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    if (
      req.headers.has("x-studio-user") &&
      req.headers.get("x-studio-user") !== userId
    )
      throw new StudioError("Session modifiée.", 403);
    const url = new URL(req.url);
    if (url.searchParams.getAll("format").length > 1) throw new SyntaxError();
    const csv = url.searchParams.get("format") === "csv";
    if (csv) url.searchParams.delete("format");
    const data = await overview(userId, parseFilters(url));
    if (csv) {
      if (data.failures.length)
        throw new StudioError(
          "Export indisponible tant que certaines sources ne répondent pas.",
          503,
        );
      return new Response(exportCSV(data), {
        headers: {
          ...privateHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition":
            'attachment; filename="monmono-' +
            data.mode +
            "-" +
            data.window.from +
            "-" +
            data.window.to +
            '.csv"',
        },
      });
    }
    return Response.json(data, { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
export async function POST(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    if (new URL(req.url).search || req.headers.get("x-studio-user") !== userId)
      throw new StudioError("Session modifiée. Rechargez le tableau.", 403);
    const input = commands.parse(await readJson(req, 100000));
    const inserted = await writeRecords(userId, input);
    return Response.json({ inserted }, { headers: privateHeaders });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505"
    )
      return fail(
        new StudioError(
          "Une référence existe déjà avec des valeurs différentes. Aucun ajout.",
          409,
        ),
      );
    return fail(error);
  }
}
