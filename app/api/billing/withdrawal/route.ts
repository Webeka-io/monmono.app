import { z } from "zod";
import { post, reply } from "@/lib/student-server";
import { costAction } from "@/lib/ai/costs";

const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("status") }),
  z.strictObject({
    action: z.literal("submit"),
    version: z.int().nonnegative(),
    confirmed: z.literal(true),
  }),
]);
export async function POST(req: Request) {
  try {
    const me = await post(req, input, 512);
    if (!me || new URL(req.url).search) return reply({}, 403);
    const { action } = me.body;
    const result = await costAction(
      action,
      {
        user: me.userId,
        version: me.body.action === "submit" ? me.body.version : null,
        terms: process.env.BILLING_CGV_VERSION || null,
      },
      true,
    );
    return reply(result);
  } catch {
    return reply(
      {
        message:
          "Impossible de vérifier le contrat. Actualise ton espace ou contacte le support.",
      },
      503,
    );
  }
}
