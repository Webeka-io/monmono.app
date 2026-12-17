import { legacySchema } from "@/lib/billing/policy";
import { withUsageBudget } from "@/lib/ai/coach-budget";
import { createHash } from "node:crypto";
import { getPlan, permissions, reserveUsage, type Plan } from "@/lib/access";
import { readData } from "@/lib/server";
import {
  authorized,
  consent,
  failure,
  json,
  type Account,
} from "@/lib/ai/server";
import { readJson } from "@/lib/ai/request";
import { guard } from "@/lib/ai/safety";
import { asIssue, proofHeaders } from "@/lib/ai/issues";
import { gatewaySettings, gradeOral } from "@/lib/ai/provider";
import { oral } from "@/lib/v2/catalogue";
import {
  oralCommand,
  type OralCommand,
  type OralState,
  type Entry,
} from "@/lib/v2/oral-contract";
import {
  checkMove,
  material,
  moveOral,
  needsReview,
  OralError,
  oralOptions,
  outcome,
  restoreOral,
  startOral,
  viewOral,
} from "@/lib/v2/oral";
import { validateGrade, type ModelGrade } from "@/lib/v2/oral-grade";
import {
  getSession,
  readPractice,
  writePractice,
  lockOral,
  unlockOral,
  PracticeError,
} from "@/lib/v2/store";

export const maxDuration = 60;

function withOral(
  req: Request,
  action: (account: Account, plan: Plan) => Promise<Response>,
) {
  return authorized(req, async (account) => {
    if (req.method !== "GET" && !req.headers.get("x-student"))
      return failure("Reconnecte-toi pour continuer.", 403);
    const plan = await getPlan(account.userId);
    if (!permissions(plan).exam)
      return failure("L’oral est réservé aux offres Pilote et Premium.", 403);
    try {
      return await action(account, plan);
    } catch (error) {
      if (error instanceof PracticeError || error instanceof OralError)
        return failure(error.message, error.status);
      throw error;
    }
  });
}

async function current(userId: string, id: string) {
  const session = await getSession(userId, id);
  if (!session || session.kind !== "oral")
    throw new OralError(404, "Série introuvable.");
  return session;
}

export function GET(req: Request) {
  return withOral(req, async ({ userId, db }, plan) => {
    const id = new URL(req.url).searchParams.get("id");
    const { profile } = (await readData(userId, db)).data;
    const rights = permissions(plan);
    const aiConfigured = !!(
      !legacySchema() &&
      profile.ai &&
      rights.analysisLimit &&
      rights.perMinute &&
      gatewaySettings("analysis")
    );
    if (id !== null) {
      const session = await current(userId, id);
      const bank = oral();
      const state = restoreOral(session.state, bank);
      return json({
        session: viewOral(session.id, session.revision, state, bank),
        aiConfigured,
      });
    }
    const practice = await readPractice(userId);
    const bank = oral();
    const sessions = practice.sessions
      .filter((s) => s.kind === "oral" && !s.complete)
      .map(({ id, updatedAt }) => ({ id, updatedAt }));
    return json({
      ...oralOptions(bank),
      sessions,
      reviews: needsReview(practice, bank),
      aiConfigured,
    });
  });
}

// Include the command, session UUID and answer in the digest. A changed
// answer on an old revision must not replay the previous correction.
function commandId(input: OralCommand) {
  const hash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    "5" + hash.slice(13, 16),
    "a" + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join("-");
}

function attemptData(
  id: string,
  sessionId: string,
  state: OralState,
  e: Entry,
) {
  return {
    id,
    sessionId,
    itemId: e.itemId,
    kind: "oral" as const,
    version: state.version,
    objectiveId: null,
    assisted: e.hint || e.rephrase,
    correct: outcome(e),
    details: { ...e, mode: state.mode, numero: state.numero },
  };
}

export function POST(req: Request) {
  return withOral(req, async (account, plan) => {
    const parsed = oralCommand.safeParse(await readJson(req, 8192));
    if (!parsed.success)
      return failure("Vérifie ton choix ou ta réponse.", 400);
    const cmd = parsed.data;
    const { id } = cmd;
    const { userId } = account;
    const ai = cmd.action === "answer" && cmd.kind === "ai";
    if (cmd.action === "answer" && cmd.answer) {
      const warning = guard(cmd.answer);
      if (warning?.stop || warning?.rejected)
        return json({ error: warning.text, ...warning }, 422);
    }
    if (ai && !(await consent(account)))
      return failure("Ton accord est nécessaire pour la correction IA.", 403);
    const requestId = commandId(cmd);
    const prior = await getSession(userId, id);
    const bank = oral();
    const previous =
      prior?.kind === "oral" ? restoreOral(prior.state, bank) : null;
    if (prior && previous?.lastRequest === requestId) {
      return json({
        session: viewOral(id, prior.revision, previous, bank),
        replayed: true,
      });
    }

    let state: OralState;
    let recorded: Entry | undefined;
    let lease: string | undefined;
    let quota: Awaited<ReturnType<typeof reserveUsage>> | undefined;
    let model: string | undefined;
    let units: number | undefined;
    let excerpts: ModelGrade["recognized"] | undefined;
    try {
      if (cmd.action === "start") {
        if (prior) throw new PracticeError(409);
        const reviews =
          cmd.selection === "mistakes"
            ? needsReview(await readPractice(userId), bank)
            : [];
        state = startOral(cmd, bank, reviews);
        quota = await reserveUsage(userId, plan, "exercise");
      } else {
        if (!prior || !previous) throw new OralError(404, "Série introuvable.");
        if (prior.revision !== cmd.revision) throw new PracticeError(409);
        checkMove(previous, cmd);
        let evidence;
        if (cmd.action === "answer" && cmd.kind === "ai" && cmd.answer) {
          const config = !legacySchema() && gatewaySettings("analysis");
          if (!config)
            return json(
              {
                error: "Paco est indisponible. Compare ta réponse toi-même.",
                code: "configuration",
              },
              503,
            );
          const { question, context, rule } = material(
            bank,
            previous,
            cmd.step,
          );
          quota = await reserveUsage(
            userId,
            plan,
            "analysis",
            requestId,
            JSON.stringify(cmd),
          );
          lease = await lockOral(userId, id, cmd.revision, requestId);
          const profile = await consent(account);
          if (!profile)
            return failure(
              "Ton accord est nécessaire pour la correction IA.",
              403,
            );
          let result;
          try {
            result = await withUsageBudget({ ...quota, feature: "oral" }, () =>
              gradeOral(
                {
                  question: context ? context + ". " + question : question,
                  answer: cmd.answer!,
                  ...rule,
                },
                req.signal,
              ),
            );
            req.signal.throwIfAborted();
            if ((await consent(account))?.revision !== profile.revision)
              return failure("Ton accord a changé pendant la correction.", 403);
          } catch (error) {
            return json(
              {
                error:
                  "Paco n’a pas pu corriger ta réponse. Passe à l’autocorrection.",
                code: asIssue(error).code,
              },
              503,
            );
          }
          units = result.tokens;
          model = config.model;
          evidence = validateGrade(
            previous.entries[previous.index].itemId,
            cmd.answer,
            rule,
            result.grade,
          );
          // Aucun extrait dans la base, ni dans les réponses intermédiaires d’un examen.
          if (previous.mode === "revision" && evidence.verdict !== "incertain")
            excerpts = result.grade.recognized;
        }
        const move = moveOral(previous, cmd, evidence);
        state = move.state;
        recorded = move.recorded;
      }
      state.lastRequest = requestId;
      const approved = oral();
      restoreOral(state, approved);
      const receipt = await writePractice(userId, {
        requestId,
        lease,
        session: {
          id,
          kind: "oral",
          revision: prior?.revision ?? 0,
          state,
          complete: state.phase === "done",
        },
        attempt: recorded
          ? attemptData(requestId, id, state, recorded)
          : undefined,
        review: !!recorded,
      });
      lease = undefined;
      if (receipt.duplicate) {
        const latest = await current(userId, id);
        return json({
          session: viewOral(
            id,
            latest.revision,
            restoreOral(latest.state, approved),
            approved,
          ),
          replayed: true,
        });
      }
      if (quota) {
        await quota.commit(units);
        quota = undefined;
      }
      const session = viewOral(id, receipt.revision!, state, approved);
      const response = json({ session, excerpts });
      if (model)
        for (const [key, value] of Object.entries(proofHeaders("oral", model)))
          response.headers.set(key, value);
      return response;
    } finally {
      if (lease) await unlockOral(userId, lease).catch(() => {}); // expiration automatique si le réseau coupe
      if (quota) await quota.release();
    }
  });
}
