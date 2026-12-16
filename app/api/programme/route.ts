import { createHash } from "node:crypto";
import { AccessError, getPlan, permissions, reserveUsage } from "@/lib/access";
import { today } from "@/lib/model";
import { readData } from "@/lib/server";
import { post, reply } from "@/lib/student-server";
import { edition, examen } from "@/lib/v2/catalogue";
import { recommendedActivity } from "@/lib/v2/coaching-server";
import { activities } from "@/lib/v2/programme";
import { correction } from "@/lib/v2/programme-cases";
import { programmeCommand } from "@/lib/v2/programme-forms";
import {
  getAttempt,
  PracticeError,
  readPractice,
  setReviewDays,
  writePractice,
  type PracticeAttempt,
} from "@/lib/v2/store";

// L’identité et la date du profil fixent une seule fiche, même pour deux
// premières saisies en parallèle. Le navigateur ne fournit jamais son ID.
function examId(userId: string, date: string) {
  const hex = createHash("sha256")
    .update(["monmono-exam", userId, date].join("/"))
    .digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "8" + hex.slice(13, 16),
    "a" + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}

export async function POST(req: Request) {
  const me = await post(req, programmeCommand);
  if (!me) return reply({}, 400);
  const { userId, db, body } = me;
  const { requestId } = body;
  try {
    const plan = await getPlan(userId);
    const rights = permissions(plan);
    if (!rights.personalized || (body.action === "exam" && !rights.exam))
      return reply({}, 403);
    const { data } = await readData(userId, db);
    if (!data.profile.ready) return reply({}, 403);

    if (body.action === "reminders") {
      await setReviewDays(userId, body.days);
      return reply({ saved: true });
    }
    const day = today();
    if (body.action === "exam") {
      const { exam } = body.state;
      // Une date antérieure déjà enregistrée reste rectifiable. La révision DB
      // impose un UPDATE sur le bilan de ce compte, jamais une insertion.
      if (exam > day || (exam && exam !== data.profile.exam && !body.revision))
        return reply({}, 409);
      const { revision } = await writePractice(userId, {
        requestId,
        session: {
          id: examId(userId, exam),
          kind: "examen",
          complete: body.state.outcome !== "waiting",
          revision: body.revision,
          state: body.state,
        },
      });
      return reply({ revision });
    }
    if (body.version !== edition) return reply({}, 409);
    let attempt: Omit<PracticeAttempt, "createdAt">;
    let result: ReturnType<typeof correction> | null = null;
    const base = {
      id: requestId,
      itemId: body.itemId,
      sessionId: null,
      assisted: false,
      version: edition,
    };
    if (body.action === "answer") {
      const { gearbox } = data.profile;
      if (body.gearbox !== gearbox) return reply({}, 409);
      const item = activities(gearbox).find(
        (x) => x.exerciceId === body.itemId,
      );
      if (!item || body.choice >= item.choix.length) return reply({}, 404);
      result = correction(item, body.choice);
      attempt = {
        ...base,
        kind: "programme",
        objectiveId: item.id,
        correct: result.correct,
        details: { choice: body.choice, gearbox },
      };
    } else {
      const card = examen().manoeuvres.find((x) => x.id === body.itemId);
      if (!card) return reply({}, 404);
      attempt = {
        ...base,
        kind: "manoeuvre",
        objectiveId: card.objectifId,
        correct: null,
        assisted:
          body.action === "return" &&
          ["verbal", "intervention"].includes(body.help),
        details:
          body.action === "prepare"
            ? { action: "prepare" }
            : { action: "return", help: body.help },
      };
    }

    const prior = await getAttempt(userId, requestId);
    if (prior) {
      const same =
        prior.kind === attempt.kind &&
        prior.itemId === attempt.itemId &&
        prior.version === edition &&
        Object.entries(attempt.details).every(
          ([key, value]) => prior.details[key] === value,
        );
      return same ? reply(result ?? { saved: true }) : reply({}, 409);
    }
    const recommended =
      body.action === "answer" &&
      data.profile.analytics &&
      recommendedActivity(data, (await readPractice(userId)).attempts, day) ===
        body.itemId;
    const quota = await reserveUsage(userId, plan, "exercise");
    const { duplicate } = await writePractice(userId, {
      requestId,
      attempt,
      review: body.action === "answer",
      recommended,
    }).catch(async (error) => {
      await quota.release();
      throw error;
    });
    if (duplicate) await quota.release();
    else await quota.commit();
    return reply(result ?? { saved: true });
  } catch (error) {
    return reply(
      {},
      error instanceof AccessError || error instanceof PracticeError
        ? error.status
        : 503,
    );
  }
}
