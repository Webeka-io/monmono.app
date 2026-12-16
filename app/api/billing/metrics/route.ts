import { post, reply } from "@/lib/student-server";
import { premiumInteraction, recordPremium } from "@/lib/billing/metrics";

export async function POST(req: Request) {
  const me = await post(req, premiumInteraction, 256);
  if (!me) return reply({}, 403);
  await recordPremium(me.userId, me.body.action, me.body.context);
  return reply({ ok: true });
}
