import { authorize } from "@/lib/studio/admin";
import { missing, streamDraft, drafts } from "@/lib/library/interactive";
import { getSession } from "@/lib/v2/store";
import { restoreOral } from "@/lib/v2/oral";
import { oral } from "@/lib/v2/catalogue";
import { permissions, getPlan } from "@/lib/access";
import { privateHeaders } from "@/app/auth/config";
import { z } from "zod";
export async function GET(req: Request) {
  try {
    if (
      !process.env.PACO_APP_DIR ||
      process.env.SUPABASE_ENV !== "local" ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      return missing();
    const { userId } = await authorize(req, true);
    const rights = permissions(await getPlan(userId));
    if (!rights.exam) return missing();
    const p = new URL(req.url).searchParams;
    let id = p.get("id") || "";
    const phase = p.get("phase") || "",
      ext = p.get("ext") || "";
    if (p.has("session")) {
      const session = await getSession(
        userId,
        z.uuid().parse(p.get("session")),
      );
      if (
        !session ||
        session.kind !== "oral" ||
        String(session.revision) !== p.get("rev")
      )
        return missing();
      const state = restoreOral(session.state, oral());
      if (state.phase !== phase) return missing();
      id = state.entries[state.index].itemId;
    } else if (!/^(mm-|exam-|man-)/.test(id)) return missing();
    if (ext === "script" && ["question", "correction"].includes(phase)) {
      const step = (await drafts())?.episodes
        .flatMap((e) => e.steps)
        .find((s) => s.id === id);
      if (!step) return missing();
      return Response.json(
        {
          text: phase === "question" ? step.question : step.correction,
          point: id === "geste-ve-02",
        },
        { headers: privateHeaders },
      );
    }
    return await streamDraft(req, id, phase, ext);
  } catch {
    return missing();
  }
}
