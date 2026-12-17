import { privateHeaders } from "@/app/auth/config";
import { authorize, fail } from "@/lib/studio/admin";
import { StudioError } from "@/lib/studio/db";
import { learnerFacts } from "@/lib/profit/admin";
import { parseLearnerFilters } from "@/lib/profit/calendar";
import { exportLearnerCSV } from "@/lib/profit/export";
import { learnerReport, learnerDetail } from "@/lib/profit/learner-report";
import { checkProfitSession } from "@/lib/profit/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    checkProfitSession(req, userId, true);
    const query = parseLearnerFilters(new URL(req.url));
    const anchor = new Date();
    const { facts, mode } = await learnerFacts(userId, query, anchor);
    if (query.detail) {
      const detail = learnerDetail(facts, query, mode, anchor);
      if (!detail)
        throw new StudioError("Référence absente de la sélection.", 404);
      return Response.json(detail, { headers: privateHeaders });
    }
    const data = learnerReport(facts, query, mode, anchor);
    if (query.format === "csv")
      return new Response(exportLearnerCSV(data, query), {
        headers: {
          ...privateHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition":
            'attachment; filename="monmono-ia-' +
            mode +
            "-" +
            data.updatedAt.slice(0, 10) +
            '.csv"',
        },
      });
    return Response.json(data, { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
