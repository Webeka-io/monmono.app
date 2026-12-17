import { generationReady } from "@/lib/studio/generation-ready";
import { Activity, CalendarRange, CircleHelp } from "lucide-react";
import { useStudio, when } from "./common";

const monitors: Record<string, string> = {
  worker: "Service vidéo et base de données",
  storage: "Stockage privé",
  kit: "Kit privé",
  "kit-v2": "Kit Paco-v2",
  cache: "Espace temporaire et cache privé",
  voice: "Voix ElevenLabs",
  astra: "GPT-6.3 Astra",
  budget: "Plafonds de dépense",
  reminder: "Rappel privé",
};

export function Diagnostic() {
  const { s } = useStudio();
  const cfg = s.settings;
  const worker = cfg.health.find((h) => h.component === "worker");
  const stale =
    worker && Date.parse(s.now) - Date.parse(worker.checked_at) > 180000;
  return (
    <section className="card stack">
      <h2>
        <Activity size={21} /> Diagnostic du service vidéo
      </h2>
      <p>
        Dernier passage · {worker ? when(worker.checked_at) : "Non vérifié"}.
        Les contrôles ci-dessous proviennent du processus distant.
      </p>
      {(!worker || stale) && (
        <p className="warn">
          {stale
            ? "Aucun passage depuis plus de trois minutes."
            : "Aucun passage enregistré."}{" "}
          Vérifie que le service tourne et accède à la base.
        </p>
      )}
      <p>
        Connexion directe de <code>paco_worker</code> ·{" "}
        {cfg.worker_login
          ? "autorisée"
          : "désactivée. En hébergement, fais vérifier LOGIN par l’opérateur habilité. La pile locale peut changer de rôle dans la transaction."}
      </p>
      {Object.entries(monitors).map(([id, label]) => {
        const h = cfg.health.find((row) => row.component === id);
        const old =
          stale ||
          (h &&
            Date.parse(s.now) - Date.parse(h.checked_at) >
              (["astra", "voice"].includes(id) ? 3900000 : 180000));
        const ok = !h || old ? null : h.ok;
        return (
          <div key={id} className="diagnostic-row rule">
            <div className="stack tight">
              <h3>{label}</h3>
              <small>
                Dernier contrôle réussi ·{" "}
                {h?.success_at ? when(h.success_at) : "Non vérifié"}
              </small>
              {["astra", "voice"].includes(id) && (
                <small>
                  Dernière réponse Gateway au format validé ·{" "}
                  {h?.validatedAt ? when(h.validatedAt) : "Aucune preuve"}
                </small>
              )}
            </div>
            <div>
              {h && <p>{h.detail}</p>}
              {ok !== true && (
                <small>
                  {h?.remedy ||
                    "Vérifie les accès du service puis actualise le Studio."}
                </small>
              )}
            </div>
            <span
              className={"badge " + (ok === null ? "" : ok ? "good" : "bad")}
            >
              {ok === null ? "Non vérifié" : ok ? "Conforme" : "À corriger"}
            </span>
          </div>
        );
      })}
      {cfg.health
        .filter((h) => !(h.component in monitors))
        .map((h) => (
          <div key={h.component} className="rule">
            <strong>{h.component}</strong> · {h.detail} {h.remedy}{" "}
            <small>
              Dernier succès ·{" "}
              {h.success_at ? when(h.success_at) : "Non vérifié"}
            </small>
          </div>
        ))}
    </section>
  );
}
const number = (n: number | null) =>
  n === null
    ? "Non vérifié"
    : n.toLocaleString("fr-FR", { maximumFractionDigits: 5 });
const providers: Record<string, string> = {
  astra: "Astra",
  search: "Recherche",
  voice: "Voix ElevenLabs",
};

export function Automation() {
  const { s, run, busy } = useStudio();
  const cfg = s.settings;
  const waiting =
    cfg.preparation && !generationReady(cfg.health, new Date(s.now));
  return (
    <>
      <section className="card stack">
        <div className="row spread">
          <h2>
            <CalendarRange size={22} /> Préparation de la semaine
          </h2>
          <span
            className={"badge " + (cfg.preparation && !waiting ? "good" : "")}
          >
            {waiting
              ? "En attente"
              : cfg.preparation
                ? "Activée"
                : "Désactivée"}
          </span>
        </div>
        <p>
          Chaque vendredi à {cfg.prepare_at.slice(0, 5)} (heure de Paris), Paco
          prépare les vidéos du lundi au dimanche suivants. Le dimanche, il
          dépose un rappel privé dans Ma semaine. Seuls les épisodes que tu
          valides peuvent partir.
        </p>
        <div className="stack tight rule">
          {waiting && (
            <p className="warn">
              La préparation est programmée. Elle attend la vérification du
              moteur vidéo, du kit graphique, du stockage, de la voix ElevenLabs
              et du budget. Consulte le diagnostic ci-dessous.
            </p>
          )}
          <h3>Budget avant activation</h3>
          <p>
            Gateway · <code>openai/gpt-6.3-astra</code>. Vérifie les crédits
            disponibles, la désactivation de la recharge automatique et les
            limites en dollars du service.
          </p>
          <small>
            Plafonds obligatoires · <code>PACO_STUDIO_DAILY_USD</code> et{" "}
            <code>PACO_STUDIO_MONTHLY_USD</code>, appels Astra, recherches, voix
            et caractères.
          </small>
          <div className="triptych">
            {cfg.costs.map((c) => {
              const unit = c.provider === "voice" ? " €" : " appels";
              const limit = (v: number | null) =>
                v ? number(v) + unit : "sans plafond configuré";
              return (
                <article className="tile stack tight" key={c.provider}>
                  <h4>{providers[c.provider] ?? c.provider}</h4>
                  <strong>
                    7 épisodes ·{" "}
                    {c.weekEstimate === null
                      ? "Non vérifié"
                      : number(c.weekEstimate) + unit}
                  </strong>
                  <small>
                    Jour · {number(c.day)} / {limit(c.dailyLimit)}
                    <br />
                    Mois · {number(c.month)} / {limit(c.monthlyLimit)}
                  </small>
                  <small>
                    Consommation enregistrée ·{" "}
                    {c.actual === null
                      ? "Non vérifié"
                      : number(c.actual) + unit}
                  </small>
                  {!!c.uncertain && (
                    <p className="warn">{c.uncertain} appel(s) à rapprocher</p>
                  )}
                </article>
              );
            })}
          </div>
          <details>
            <summary>Consommation par épisode</summary>
            <button
              type="button"
              className="outline"
              disabled={busy}
              onClick={() =>
                void run(
                  { action: "reconcileStudio" },
                  "Contrôle des reçus disponibles terminé.",
                )
              }
            >
              Rapprocher les générations manuelles
            </button>
            <small>
              Jusqu’à quatre reçus Gateway, sans nouvelle génération. Le worker
              vérifie ses propres appels.
            </small>
            <p>
              Estimations à rapprocher des relevés des fournisseurs. Une demande
              sans réponse certaine conserve sa réservation.
            </p>
            {!cfg.usage.length && (
              <small>Aucune consommation enregistrée.</small>
            )}
            {cfg.usage.map((row) => (
              <div className="rule" key={row.label}>
                <strong>{row.label}</strong>
                <p>
                  {row.calls} appel(s) · {number(row.tokens)} jetons ·{" "}
                  {number(row.usd)} USD · Voix {number(row.voiceEUR)} €
                </p>
                <small>
                  {row.confirmed} reçu(s) Gateway confirmé(s) · {row.uncertain}{" "}
                  résultat(s) à contrôler
                </small>
                {!!row.pendingUSD && (
                  <small>
                    Provision sans coût connu · {number(row.pendingUSD)} USD
                  </small>
                )}
                {!!row.byok && (
                  <p className="warn">
                    {row.byok} appel(s) BYOK. Vérifie la part externe et le
                    compte de facturation avant reprise.
                  </p>
                )}
              </div>
            ))}
          </details>
        </div>
        <form
          className="stack rule"
          key={[
            cfg.preparation,
            cfg.notifications,
            cfg.prepare_at,
            cfg.remind_at,
          ].join("-")}
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const preparation = fields.has("preparation"),
              notifications = fields.has("notifications");
            if (
              ((preparation && !cfg.preparation) ||
                (notifications && !cfg.notifications)) &&
              !confirm(
                "Activer les options cochées ? La préparation peut consommer du budget et le rappel par e-mail nécessite une messagerie autorisée.",
              )
            )
              return;
            await run(
              {
                action: "automation",
                preparation,
                notifications,
                prepare_at: String(fields.get("prepare")),
                remind_at: String(fields.get("remind")),
              },
              "Préparation et rappel enregistrés.",
            );
          }}
        >
          <div className="fields">
            <div>
              <label>
                <input
                  type="checkbox"
                  name="preparation"
                  defaultChecked={cfg.preparation}
                />
                Préparation automatique
              </label>
              <label>
                Vendredi, heure de Paris
                <input
                  required
                  type="time"
                  name="prepare"
                  defaultValue={cfg.prepare_at}
                />
              </label>
            </div>
            <div>
              <label>
                <input
                  type="checkbox"
                  name="notifications"
                  defaultChecked={cfg.notifications}
                />
                Rappel privé par e-mail
              </label>
              <label>
                Dimanche, heure de Paris
                <input
                  required
                  type="time"
                  name="remind"
                  defaultValue={cfg.remind_at}
                />
              </label>
            </div>
          </div>
          <small>
            <CircleHelp size={15} /> Le rappel par e-mail est réservé à
            l’administrateur désigné. La diffusion se règle séparément dans Make
            · Studio Paco.
          </small>
          <button className="solid" disabled={busy}>
            Enregistrer la préparation et le rappel
          </button>
        </form>
      </section>
      <Diagnostic />
    </>
  );
}
