import { sessionClient } from "../server";
import { targetSchema, type Target, type VoiceContext } from "./types";
import { AccessError, permissions, type Plan } from "../billing/policy";
import { context } from "../ai/context";
import { officialCards, currentCard } from "../ai/safety";
import { exercises, skills } from "../catalog";
import { available } from "../practice";
import { today, type Data } from "../model";
import { oral } from "../v2/catalogue";
import { material, startOral } from "../v2/oral";

type ExerciseTarget = Extract<Target, { mode: "exercise" }>;
const denied = () =>
  new AccessError(403, "Ce contenu n’est pas disponible pour cet appel.");

async function attempt(user: string, target: ExerciseTarget) {
  const db = await sessionClient();
  const { data, error } = await db
    .from("exercise_attempts")
    .select("id,user_id,exercise_id,version,choice,correct")
    .eq("user_id", user)
    .eq("id", target.attemptId)
    .eq("exercise_id", target.id)
    .eq("version", target.version)
    .maybeSingle();
  if (error) throw new AccessError(503, "Impossible de vérifier l’exercice.");
  return data;
}

const reads = {
  attempt,
  now: () => new Date(),
};

function exam(now: Date): VoiceContext {
  const bank = oral(now);
  // A fixed three-part rehearsal. Both reviewed cards have a single official
  // source. Never fall back to another (e.g. manufacturer-only) item on expiry.
  if (!bank.series.some((s) => s.numero === "46")) throw denied();
  const state = startOral(
    {
      id: crypto.randomUUID(),
      action: "start",
      mode: "exam",
      selection: "series",
      numero: "46",
    },
    bank,
  );
  return {
    cards: state.entries.map(({ step }) => {
      const item = material(bank, state, step);
      const url = item.source[0];
      const origin = new URL(url).origin;
      const legal = origin === "https://www.legifrance.gouv.fr";
      if (
        item.source.length !== 1 ||
        (step === "secours"
          ? origin !== "https://www.securite-civile.interieur.gouv.fr"
          : !legal)
      )
        throw denied();
      return {
        question: item.question,
        answer: item.expected.join(" "),
        source: legal ? "Légifrance" : "Sécurité civile",
        url,
      };
    }),
  };
}

// The route supplies only a freshly authenticated account, current saved
// profile and server-computed plan. Never pass the learner's free text to the
// agent, even after redaction. No read is cached across account revisions.
export async function voiceContext(
  userId: string,
  data: Data,
  plan: Plan,
  input: Target,
  read: typeof reads = reads,
): Promise<VoiceContext> {
  const { profile } = data;
  if (!profile.ready || !profile.ai) throw denied();
  const target = targetSchema.parse(input);
  const base: VoiceContext = profile.gearbox
    ? { gearbox: profile.gearbox }
    : {};
  const now = read.now();
  switch (target.mode) {
    case "question":
      return base;
    case "debrief": {
      // No messages from any revision. Project just the confirmed topic.
      const { dernierObjectif } = context(data, 0, []);
      if (dernierObjectif?.texte) base.goal = skills[dernierObjectif.theme];
      return base;
    }
    case "exam":
      if (!permissions(plan).exam) throw denied();
      return exam(now);
    case "exercise": {
      const x = exercises.find(
        (e) => e.id === target.id && e.version === target.version,
      );
      if (!x || x.type === "card" || !available(x, plan, profile, today(now)))
        throw denied();
      const row = await read.attempt(userId, target);
      if (
        !row ||
        row.user_id !== userId ||
        row.id !== target.attemptId ||
        row.exercise_id !== x.id ||
        row.version !== x.version ||
        !x.choices[row.choice] ||
        row.correct !== (row.choice === x.answer)
      )
        throw denied();
      if (x.source) {
        const card = officialCards.find(
          (c) =>
            c.id === x.id &&
            c.url === x.source?.url &&
            currentCard(c, now.getTime()),
        );
        if (!card) throw denied();
        return {
          topic: x.title,
          cards: [
            {
              question: x.title,
              answer: card.answer,
              source: x.source.title,
              url: card.url,
            },
          ],
        };
      }
      return { topic: x.title, passage: x.correction + " " + x.explanation };
    }
    case "video":
      // This installation has no authorized student video catalogue.
      throw denied();
  }
}

// Eligibility preview exposes neither an exam item nor the official answer.
export function examAvailable(now = new Date()) {
  try {
    return exam(now).cards?.length === 3;
  } catch {
    return false;
  }
}
