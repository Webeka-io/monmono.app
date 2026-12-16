import { z } from "zod";
import { post, reply } from "@/lib/student-server";
import { billingOptions, getPlan } from "@/lib/access";
import { readData } from "@/lib/server";
import { eligibleOffer } from "@/lib/billing/invites";
import { availablePreview, oralAvailable } from "@/lib/billing/preview";

export async function POST(req: Request) {
  const me = await post(
    req,
    z.strictObject({ context: z.enum(["video", "exam"]) }),
    256,
  );
  if (!me) return reply({}, 403);
  try {
    const { userId, db, body } = me;
    const [plan, billing, { data }] = await Promise.all([
      getPlan(userId),
      billingOptions(userId),
      readData(userId, db),
    ]);
    if (!eligibleOffer(plan, billing)) return reply({});
    if (body.context === "video")
      return reply({ video: await availablePreview(data.profile) });
    return reply({ exam: await oralAvailable(userId, data.profile) });
  } catch {
    return reply({}, 503);
  }
}
