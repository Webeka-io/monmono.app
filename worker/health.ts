import { limits } from "./budget";
import { episodeEstimate, voiceEstimate, positive } from "./studio-rates";
import { access, constants, statfs, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute } from "node:path";
import { verifyPacoV2 } from "./engine/library";
import { production, StudioError, transaction } from "../lib/studio/db";
import { storageReady } from "../lib/studio/storage";
import { astraModel } from "./astra-client";
import { alignedVoice, verifyKit } from "./engine";
import { designatedAdmin, mailConfig } from "./reminders";

type Check = {
  component: string;
  ok: boolean | null;
  detail: string;
  remedy: string;
};
function check(
  component: string,
  ok: boolean | null,
  detail: string,
  remedy = "",
): Check {
  return { component, ok, detail, remedy };
}

export function budgetCheck(
  env: Record<string, string | undefined> = process.env,
  now = new Date(),
  reservedUSD = 0,
) {
  const caps = (["astra", "search", "voice"] as const).map((provider, i) => {
    const { dailyLimit, monthlyLimit } = limits(provider, env);
    return {
      configured: !!dailyLimit && !!monthlyLimit,
      label:
        ["Astra", "Recherche", "Voix"][i] +
        " " +
        (dailyLimit ?? "—") +
        "/" +
        (monthlyLimit ?? "—") +
        (i === 2 ? " €" : " appels"),
    };
  });
  const daily = positive(env, "PACO_STUDIO_DAILY_USD");
  const monthly = positive(env, "PACO_STUDIO_MONTHLY_USD");
  const chars = positive(env, "PACO_ELEVENLABS_CHARACTER_LIMIT");
  const episode = episodeEstimate(env, now);
  const voice = voiceEstimate(10500, env, now);
  const available = Math.max(0, (monthly ?? 0) - reservedUSD);
  const valid =
    !!daily &&
    available > 0 &&
    !!episode &&
    !!voice &&
    !!chars &&
    Number.isSafeInteger(chars) &&
    caps.every((c) => c.configured);
  return check(
    "budget",
    valid,
    "Plafonds jour/mois · " +
      caps.map((c) => c.label).join(" · ") +
      " · Gateway " +
      (daily ?? "—") +
      "/" +
      (monthly ?? "—") +
      " USD · reste mensuel prudent " +
      (Math.floor(available * 100) / 100).toLocaleString("fr-FR") +
      " USD · voix " +
      (chars ?? "—") +
      " caractères/mois. " +
      (episode && voice
        ? "7 épisodes sans reprise · 21 appels Astra avec 7 recherches (" +
          (Math.ceil(episode * 700) / 100).toLocaleString("fr-FR") +
          " USD), jusqu’à 10 500 caractères (" +
          (Math.ceil(voice * 100) / 100).toLocaleString("fr-FR") +
          " €)."
        : "Tarifs ou change datés incomplets."),
    valid
      ? ""
      : "Vérifiez les tarifs et plafonds PACO_STUDIO, les appels, les caractères et les engagements du mois.",
  );
}

export async function kitCheck() {
  try {
    await verifyKit();
    return check(
      "kit",
      true,
      "Manifeste et ressources conformes sur le worker.",
    );
  } catch (error) {
    const file =
      error instanceof Error &&
      "kitFile" in error &&
      typeof error.kitFile === "string"
        ? error.kitFile
        : "manifeste.json";
    return check(
      "kit",
      false,
      "Ressource absente ou altérée · " + file,
      "Vérifie le montage en lecture seule de PACO_KIT_DIR et le kit d’origine.",
    );
  }
}

async function poseCheck() {
  try {
    await verifyPacoV2(process.env.PACO_KIT_DIR ?? "");
    return check(
      "kit-v2",
      true,
      "Empreintes et trois poses Paco-v2 vérifiées.",
    );
  } catch (error) {
    const detail =
      error instanceof Error &&
      error.message.startsWith("Fichier Paco-v2 manquant ou altéré")
        ? error.message
        : "Paco-v2/empreintes.json ou poses absentes ou invalides.";
    return check(
      "kit-v2",
      false,
      detail,
      "Monte séparément le dossier Paco-v2 en lecture seule.",
    );
  }
}

async function cacheCheck() {
  try {
    const cache = process.env.PACO_CACHE_DIR;
    if (!cache || !isAbsolute(cache)) throw Error();
    await access(cache, constants.R_OK | constants.W_OK);
    const space = await statfs(tmpdir());
    if (space.bavail * space.bsize < 1_000_000_000) throw Error();
    return check(
      "cache",
      true,
      "Cache des prises accessible et au moins 1 Go temporaire disponible.",
    );
  } catch {
    return check(
      "cache",
      false,
      "Cache indisponible ou espace temporaire insuffisant.",
      "Vérifie PACO_CACHE_DIR, son volume et 1 Go libre pour le montage.",
    );
  }
}

export function astraCheck(
  probe: boolean,
  env: Record<string, string | undefined> = process.env,
) {
  try {
    const model = astraModel(env);
    return check(
      "astra",
      probe ? true : null,
      model +
        " · configuration Gateway pour la rédaction et la recherche, sans inférence de contrôle.",
      probe ? "" : "Vérifier PACO_PROVIDER_CHECKS sur le worker de production.",
    );
  } catch (e) {
    return check(
      "astra",
      false,
      e instanceof StudioError
        ? e.message
        : "Configuration Gateway non confirmée.",
      "Vérifiez le modèle, les droits de recherche et les sorties structurées du Studio.",
    );
  }
}

export function voiceCheck(
  probe: boolean,
  env: Record<string, string | undefined> = process.env,
) {
  if (env.PACO_RENDER_OFFLINE === "true" && env.SUPABASE_ENV === "local")
    return check("voice", null, "Voix de démonstration locale, non publiable.");
  try {
    const route = alignedVoice(env);
    return check(
      "voice",
      probe ? true : null,
      route.model +
        " · configuration Gateway déclarée pour la voix privée et les horodatages. Aucune synthèse de contrôle.",
      probe ? "" : "Vérifier PACO_PROVIDER_CHECKS sur le worker de production.",
    );
  } catch (e) {
    return check(
      "voice",
      false,
      e instanceof StudioError ? e.message : "Voix Gateway indisponible.",
      "Vérifiez le mode, la voix privée, ses droits et l’alignement sur Gateway.",
    );
  }
}

export async function heartbeat(now: Date): Promise<void> {
  const allowed = production() && process.env.PACO_PROVIDER_CHECKS === "true";
  const [kit, poses, cache, storage] = await Promise.all([
    kitCheck(),
    poseCheck(),
    cacheCheck(),
    storageReady(),
  ]);
  await transaction(async (db) => {
    const {
      rows: [status],
    } = await db.query(`select current_user as role,rolcanlogin,notifications,
      (select coalesce(sum(case when details->>'status'='confirmed' then (details->>'totalUSD')::numeric
         else greatest((details->>'provisionUSD')::numeric,(details->>'estimateUSD')::numeric) end),0)
       from studio.paco_costs where details->>'gateway'='true' and details->>'status'<>'cancelled'
         and created_at>=date_trunc('month',now(),'Europe/Paris')) as reserved_usd,
      (select email_state from studio.paco_reminders order by monday desc limit 1) as last_email
      from pg_roles cross join studio.paco_settings where rolname=current_user`);
    const worker =
      status.role === "paco_worker" &&
      (status.rolcanlogin || process.env.SUPABASE_ENV === "local");
    const external = status.notifications;
    const valid = (await designatedAdmin(db)) && mailConfig();
    const failure =
      external && ["failed", "unknown"].includes(status.last_email);
    const checks = [
      check(
        "worker",
        worker,
        worker
          ? "Accès PostgreSQL sous paco_worker confirmé."
          : "Connexion directe paco_worker désactivée.",
        worker ? "" : "Fais vérifier LOGIN par l’opérateur habilité.",
      ),
      check(
        "storage",
        storage,
        storage
          ? "Accès au stockage privé confirmé."
          : "Stockage indisponible ou configuration non conforme.",
        storage
          ? ""
          : "Vérifie les accès, la confidentialité, les types et la taille des buckets.",
      ),
      kit,
      poses,
      cache,
      budgetCheck(process.env, now, Number(status.reserved_usd)),
      astraCheck(allowed),
      voiceCheck(allowed),
      check(
        "reminder",
        !external || (!!valid && !failure),
        !external
          ? "Rappel interne seul."
          : !valid
            ? "Envoi privé non configuré."
            : failure
              ? "Dernier envoi refusé ou incertain."
              : "Rappel interne et courriel configurés.",
        !external
          ? ""
          : !valid
            ? "Vérifie l’administrateur désigné et l’autorisation d’envoi du worker."
            : failure
              ? "Contrôle l’envoi chez le fournisseur. Pas de nouvel essai automatique."
              : "",
      ),
    ];
    for (const c of checks)
      await db.query(
        `insert into studio.paco_heartbeats as h(component,checked_at,success_at,ok,detail,remedy)
      values($1,$2,case when $3::boolean then $2::timestamptz end,$3,$4,$5)
      on conflict(component) do update set checked_at=excluded.checked_at,
      success_at=coalesce(excluded.success_at,h.success_at),ok=excluded.ok,detail=excluded.detail,remedy=excluded.remedy
      where h.checked_at<=excluded.checked_at`,
        [c.component, now, c.ok, c.detail, c.remedy],
      );
  }, "worker");
  // Témoin local au conteneur après écriture effective en base. Aucune donnée privée.
  if (process.env.PACO_HEALTH_FILE)
    await writeFile(process.env.PACO_HEALTH_FILE, now.toISOString(), {
      mode: 0o600,
    });
}
