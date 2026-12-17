import { apply } from "@/lib/journal/server";
import { z } from "zod";
import { detachInstallation } from "@/lib/push/preferences";
import { post, reply } from "@/lib/student-server";
import { admin, reauthenticate, sessionClient } from "@/lib/server";
import { cancelBeforeDelete } from "@/lib/access";
import { forgetPractice } from "@/lib/v2/store";
const request = z.discriminatedUnion("action", [
  z.object({ action: z.literal("forget") }),
  z.strictObject({
    action: z.literal("forget-practice"),
    confirmation: z.literal("EFFACER"),
  }),
  z.object({
    action: z.literal("delete"),
    confirmation: z.literal("SUPPRIMER"),
    password: z.string().min(1).max(512),
  }),
]);
export async function POST(req: Request) {
  const me = await post(req, request);
  if (!me) return reply({}, 400);
  const { userId, email, body } = me;
  if (body.action === "forget-practice") {
    try {
      await forgetPractice(userId);
      return reply({ forgotten: true });
    } catch {
      return reply({}, 503);
    }
  }
  if (body.action === "forget") {
    const ok = await apply(userId, "forget", {}).catch(() => false);
    return reply({}, ok ? 200 : 503);
  }
  if (!(await reauthenticate(email, body.password, userId)))
    return reply({}, 403);
  try {
    await cancelBeforeDelete(userId);
  } catch {
    return reply({}, 409);
  }
  await detachInstallation().catch(() => {});
  const { error } = await admin().auth.admin.deleteUser(userId);
  if (error) return reply({}, 503);
  await (await sessionClient(true)).auth.signOut({ scope: "local" });
  return reply({ deleted: true });
}
