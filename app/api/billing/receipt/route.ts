import { privateHeaders } from "@/app/auth/config";
import { receiptText } from "@/lib/billing/receipt-mail";
import { lastCancellation } from "@/lib/billing/cancel";
import { billingScope } from "@/lib/billing/policy";
import { admin, identity } from "@/lib/server";
import { reply } from "@/lib/student-server";

export async function GET(req: Request) {
  try {
    if (req.headers.get("sec-fetch-site") === "cross-site")
      return reply({}, 403);
    const me = await identity();
    if (!me) return reply({}, 401);
    const mode = billingScope();
    if (!mode) return reply({}, 503);
    const receipt = await lastCancellation(admin(), mode, me.userId);
    if (!receipt) return reply({}, 404);
    return new Response(receiptText(receipt), {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="mon-mono-resiliation.txt"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return reply({}, 503);
  }
}
