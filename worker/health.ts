import { allowance, creditWindow } from "./budget";
import { access, constants, statfs, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute } from "node:path";
import { verifyPacoV2 } from "./engine/library";
import { production, transaction } from "../lib/studio/db";
import { storageReady } from "../lib/studio/storage";
import { checkAstra, astraModel } from "./astra-client";
import { checkVoiceCredits, verifyKit, voiceId } from "./engine";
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
  const read = (key: string) => {
    const value = Number(env["PACO_" + key]);
    return Number.isFinite(value) && value > 0 ? value : 0;
  };
  const labels = ["Astra", "Recherche", "Voix"];
  const caps = ["ASTRA_", "SEARCH_", ""].map((scope, i) => {
    const daily = read(scope + "DAILY_BUDGET"),
      monthly = read(scope + "MONTHLY_BUDGET");
    return {
      configured:
        daily > 0 &&
        monthly > 0 &&
        (i === 2 || [daily, monthly].every(Number.isSafeInteger)),
      label:
        labels[i] + " " + daily + "/" + monthly + (i === 2 ? " €" : " appels"),
    };
  });
  const unit = read("COST_PER_CHARACTER");
  const daily = read("OPENAI_DAILY_USD"),
    monthly = read("OPENAI_MONTHLY_USD"),
    chars = read("ELEVENLABS_CHARACTER_LIMIT");
  const credit = creditWindow(env, now);
  const available = Math.max(0, (credit ?? 0) - reservedUSD);
  const estimate =
    7 *
    (allowance("research") + allowance("script") + allowance("review") + 0.01);
  const valid =
    available > 0 &&
    unit > 0 &&
    caps.every((c) => c.configured) &&
    daily > 0 &&
    monthly > 0 &&
    chars > 0 &&
    Number.isSafeInteger(chars);
  return check(
    "budget",
    valid,
    "Plafonds jour/mois · " +
      caps.map((c) => c.label).join(" · ") +
      " · OpenAI " +
      daily +
      "/" +
      monthly +
      " USD · " +
      (credit
        ? "Plafond cumulé des crédits inclus " +
          credit +
          " USD jusqu’au " +
          env.PACO_OPENAI_INCLUDED_UNTIL +
          " exclu. Reste estimé " +
          (Math.floor(available * 100) / 100).toLocaleString("fr-FR") +
          " USD."
        : "Crédits inclus non confirmés ou expirés.") +
      " · ElevenLabs " +
      chars +
      " caractères/mois. Pour 7 épisodes sans reprise, prévoir 21 appels Astra, 7 recherches (" +
      (Math.ceil(estimate * 100) / 100).toLocaleString("fr-FR") +
      " USD de réservation cumulée) et jusqu’à 10 500 caractères" +
      (unit
        ? " (" +
          (Math.ceil(10500 * unit * 100) / 100).toLocaleString("fr-FR") +
          " € estimés)."
        : "."),
    valid
      ? ""
      : available > 0
        ? "Renseigne tous les plafonds et le coût par caractère avant activation."
        : "Vérifie le solde de l’organisation, le plafond cumulé des crédits inclus et leur date limite avant activation.",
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

async function astraCheck(probe: boolean) {
  let model: string;
  try {
    model = astraModel();
  } catch {
    return check(
      "astra",
      false,
      "Modèle Astra ou clé absents ou incompatibles.",
      "Vérifie les accès OpenAI dédiés à Astra sur le worker.",
    );
  }
  if (!probe)
    return check(
      "astra",
      null,
      model + " · Accès non vérifié.",
      "Autorise les contrôles de disponibilité sur le worker de production.",
    );
  try {
    const result = await checkAstra();
    return check(
      "astra",
      true,
      result.model + " au catalogue · " + result.quota,
      "Confirme recherche et sortie structurée avec le premier traitement autorisé.",
    );
  } catch {
    return check(
      "astra",
      false,
      "Accès au modèle non confirmé.",
      "Vérifie la clé, les droits sur le modèle et les quotas.",
    );
  }
}

export async function voiceCheck(probe: boolean, send = fetch) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (
    process.env.PACO_RENDER_OFFLINE === "true" &&
    process.env.SUPABASE_ENV === "local"
  )
    return check("voice", null, "Voix de démonstration locale, non publiable.");
  if (
    !key ||
    process.env.ELEVENLABS_VOICE_ID !== voiceId ||
    process.env.PACO_RENDER_OFFLINE !== "false"
  )
    return check(
      "voice",
      false,
      "Voix officielle indisponible.",
      "Vérifie le mode, la clé et l’identifiant Mon Mono - Paco.",
    );
  if (!probe)
    return check(
      "voice",
      null,
      "Accès à la voix non vérifié.",
      "Autorise les contrôles de disponibilité sur le worker de production.",
    );
  try {
    await checkVoiceCredits(key, 1, AbortSignal.timeout(20000), send);
    return check(
      "voice",
      true,
      "Voix privée de Paco, tarif et crédits inclus vérifiés. Dépassement désactivé.",
    );
  } catch (e) {
    return check(
      "voice",
      false,
      e instanceof Error && e.message.startsWith("ElevenLabs indisponible ·")
        ? e.message
        : "Accès ElevenLabs non confirmé.",
      "Vérifie les droits de lecture de la voix, des modèles et du forfait ainsi que le solde de crédits inclus.",
    );
  }
}

let nextProbe = 0;
export async function heartbeat(now: Date): Promise<void> {
  const allowed = production() && process.env.PACO_PROVIDER_CHECKS === "true";
  const probe = allowed && now.getTime() >= nextProbe;
  const [kit, poses, cache, storage, providers] = await Promise.all([
    kitCheck(),
    poseCheck(),
    cacheCheck(),
    storageReady(),
    !allowed || probe
      ? Promise.all([astraCheck(probe), voiceCheck(probe)])
      : [],
  ]);
  await transaction(async (db) => {
    const {
      rows: [status],
    } = await db.query(`select current_user as role,rolcanlogin,notifications,
      (select coalesce(sum(estimate_usd),0) from studio.paco_costs) as reserved_usd,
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
      ...providers,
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
  if (probe) nextProbe = now.getTime() + 3600000;
  // Témoin local au conteneur après écriture effective en base. Aucune donnée privée.
  if (process.env.PACO_HEALTH_FILE)
    await writeFile(process.env.PACO_HEALTH_FILE, now.toISOString(), {
      mode: 0o600,
    });
}
