import { useState } from "react";
import type { ControlReport } from "./Control";
import type {
  GatewayDiagnostic,
  GatewayPrice,
  LedgerStep,
  PricePreview,
  Reconciliation,
} from "@/lib/ai/ledger-contracts";
import { decimal, readAdmin, steps, usd, type Session } from "./learner-ui";
import { date, money } from "./Overview";
import s from "./panel.module.css";
import a from "./learners.module.css";

const results = {
  ready: "À confirmer",
  confirmed: "Rapproché",
  byok: "Clé fournisseur (BYOK), part externe à vérifier",
  missing: "Justificatif absent",
  rate_limit: "Limite atteinte, réessayer plus tard",
  transient: "Incident temporaire",
  invalid: "Justificatif non conforme",
  unauthorized: "Accès Gateway refusé",
  write_error: "Écriture à reprendre",
};

export async function controlRequest<T>(
  session: Session,
  body: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await readAdmin("/api/admin/paco-control", session, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  return response.json();
}

export function Reconcile({
  session,
  onDone,
}: {
  session: Session;
  onDone: () => void;
}) {
  const [batch, setBatch] = useState<Reconciliation>();
  const [cursor, setCursor] = useState<string>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState(false);
  async function check(start?: string, token?: string) {
    if (busy) return;
    wait(true);
    warn(false);
    try {
      const result = await controlRequest<Reconciliation>(session, {
        action: "reconcile",
        cursor: start,
        preview: token,
      });
      setCursor(start);
      setBatch(result);
      if (token) onDone();
    } catch {
      warn(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details className={s.block + " " + a.reconcile}>
      <summary>Rapprocher les coûts IA</summary>
      <p>
        Cette action traite le registre de cet environnement, indépendamment des
        filtres. L’aperçu consulte uniquement les justificatifs Gateway. La
        confirmation met à jour le lot sans relancer Paco ni changer les quotas
        ou les ventes.
      </p>
      <p className={s.note}>
        Les coûts confirmés remplacent les estimations. Les montants sans preuve
        restent à vérifier. Consultez l’historique dans Coûts et alertes.
      </p>
      <div className={s.controls}>
        <button
          type="button"
          className={s.outline}
          disabled={busy}
          onClick={() => check(cursor)}
        >
          {batch || error ? "Reprendre le lot" : "Prévisualiser le premier lot"}
        </button>
        {cursor && (
          <button
            type="button"
            className={s.outline}
            disabled={busy}
            onClick={() => check()}
          >
            Revenir au début
          </button>
        )}
      </div>
      {busy && <p role="status">Vérification en cours…</p>}
      {error && (
        <p role="alert" className={s.warning}>
          Traitement interrompu. Vérifiez le registre et reprenez le lot pour
          obtenir un nouvel aperçu.
        </p>
      )}
      {batch && !error && (
        <>
          <p role="status">
            <strong>{batch.preview ? "Aperçu" : "Rapport du lot"}</strong> ·{" "}
            {batch.items.length
              ? batch.items.length +
                (batch.items.length === 1 ? " ligne" : " lignes")
              : "Aucune tentative à traiter"}
          </p>
          {batch.items.map((row, i) => (
            <article key={i} className={a.function}>
              <strong>
                {row.model} · {steps[row.step]} · {date(row.at, true)}
              </strong>
              <p>
                Réservation {money(row.provision, true)} · Estimation{" "}
                {money(row.estimated, true)} · Débit Gateway {usd(row.usd)} (
                {money(row.amountEUR, true)})
              </p>
              <p>
                {results[row.status]} ·{" "}
                {row.byok ? (
                  <>Référence fournisseur {usd(row.upstreamUsd ?? null)}</>
                ) : (
                  <>
                    Écart{" "}
                    {money(
                      row.amountEUR == null || row.estimated == null
                        ? null
                        : row.amountEUR - row.estimated,
                      true,
                    )}
                  </>
                )}
              </p>
            </article>
          ))}
          <div className={s.controls}>
            {batch.preview && (
              <button
                type="button"
                className={s.action}
                disabled={busy}
                onClick={() => check(cursor, batch.preview!)}
              >
                Confirmer le rapprochement du lot
              </button>
            )}
            {batch.cursor && (
              <button
                type="button"
                className={s.outline}
                disabled={busy}
                onClick={() => check(batch.cursor!)}
              >
                {batch.preview
                  ? "Ignorer ce lot et voir le suivant"
                  : "Voir le lot suivant"}
              </button>
            )}
          </div>
        </>
      )}
    </details>
  );
}

const service = {
  chat: "Conversation",
  analysis: "Débriefs et corrections",
  transcription: "Transcription",
  speech: "Appels continus de Paco",
  reply: "Vocaux du fil",
};
export function Diagnostics({ rows }: { rows: GatewayDiagnostic[] }) {
  return (
    <details>
      <summary>Diagnostic Gateway par service</summary>
      <p>
        Le contrôle lit la configuration. Les droits, les accords et le solde de
        chaque élève sont vérifiés lors de sa demande.
      </p>
      {!rows.length && <p className={s.warning}>Diagnostic indisponible.</p>}
      {rows.map((d) => (
        <article key={d.task}>
          <strong>
            {service[d.task]} · {d.reason ? "Bloqué" : "Configuration prête"}
          </strong>
          <p>
            Identité configurée ·{" "}
            {d.identity === "key"
              ? "Clé Gateway"
              : d.identity === "oidc"
                ? "OIDC Vercel"
                : "Aucune"}{" "}
            · {d.scope ?? "Compte non vérifié"}
          </p>
          <p>
            Modèle · {d.model ?? "Absent"} ·{" "}
            {d.modelVerified ? "Validation déclarée" : "Validation à vérifier"}
          </p>
          <p>
            Budget · {d.budget ? "Disponible" : "Indisponible"} · Dernière
            réussite observée ·{" "}
            {d.lastSuccess ? date(d.lastSuccess, true) : "aucune"}
          </p>
          {d.reason && <p className={s.warning}>{d.reason}</p>}
        </article>
      ))}
    </details>
  );
}

const models = {
  text: "openai/gpt-4.1-mini",
  transcription: "openai/gpt-transcribe",
  speech: "elevenlabs/eleven-flash-v2.5",
  reply: "elevenlabs/eleven-v4",
};
const sources = {
  simulation: "Simulation",
  provider: "Fournisseur",
  contract: "Contrat",
};
const prices = {
  text: [
    ["input", "Entrée par jeton"],
    ["cached", "Cache par jeton"],
    ["output", "Sortie par jeton"],
  ],
  transcription: [["second", "Par seconde"]],
  speech: [["character", "Par caractère"]],
} as const;
function Amount({ label, name }: { label: string; name: string }) {
  return (
    <label>
      {label}
      <input
        required
        name={name}
        inputMode="decimal"
        pattern="(0|[1-9][0-9]{0,7})([.,][0-9]{1,12})?"
        title="Nombre positif, 12 décimales au plus"
      />
    </label>
  );
}
function Price({ price: p }: { price: GatewayPrice }) {
  return (
    <article>
      <strong>
        {p.model} · {sources[p.source]} · {date(p.effective, true)} (Paris)
      </strong>
      <p>
        {prices[p.step]
          .map(([key, title]) => title + " " + usd(p[key]))
          .join(" · ")}
      </p>
      {p.step === "transcription" && (
        <p>
          Minimum {p.minimumMs} ms · Incrément {p.incrementMs} ms
        </p>
      )}
      <p>
        Réservation maximale {usd(p.maxUsd)} · 1 USD = {decimal(p.fx)} EUR (
        {p.fxSource})
      </p>
    </article>
  );
}
export function Rates({
  session,
  mode,
  rates,
  confirmed,
}: {
  session: Session;
  mode: "live" | "test";
  rates: GatewayPrice[];
  confirmed: (data: ControlReport) => void;
}) {
  const [selection, choose] = useState<keyof typeof models>("text");
  const step: LedgerStep = selection === "reply" ? "speech" : selection;
  const [preview, setPreview] = useState<PricePreview>();
  const [busy, lock] = useState(false);
  const [error, warn] = useState(false);
  const [saved, notice] = useState(false);
  async function send(form?: HTMLFormElement) {
    if (busy) return;
    lock(true);
    warn(false);
    notice(false);
    try {
      if (form) {
        const input = new FormData(form);
        const value = (key: string) =>
          String(input.get(key)).trim().replace(",", ".");
        const price = {
          action: "price",
          step,
          model: models[selection],
          serviceTier: "standard",
          effective: new Date(value("effective")).toISOString(),
          source: input.get("source"),
          fx: value("fx"),
          fxSource: input.get("fxSource"),
          maxUsd: value("maxUsd"),
          ...Object.fromEntries(prices[step].map(([key]) => [key, value(key)])),
          ...(step === "transcription" && {
            minimumMs: Number(value("minimumMs")),
            incrementMs: Number(value("incrementMs")),
          }),
        };
        setPreview(await controlRequest<PricePreview>(session, price));
      } else if (preview) {
        confirmed(
          await controlRequest<ControlReport>(session, {
            action: "price",
            ...preview.price,
            preview: preview.preview,
          }),
        );
        notice(true);
        setPreview(undefined);
      }
    } catch {
      setPreview(undefined);
      warn(true);
    } finally {
      lock(false);
    }
  }
  return (
    <details>
      <summary>
        Tarifs de calcul et change ·{" "}
        {rates.length ? rates.length + " tarifs actifs" : "à configurer"}
      </summary>
      <p>
        Renseignez le tarif standard du modèle en USD par unité, avec au plus 12
        décimales. Choisissez une date d’effet présente ou future. Vérifiez le
        tarif et le change avant confirmation. Toute nouvelle version conserve
        les montants passés.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send(event.currentTarget);
        }}
        onChange={() => {
          setPreview(undefined);
          notice(false);
        }}
      >
        <fieldset className={a.inputs} disabled={busy}>
          <label>
            Modèle et étape
            <select
              value={selection}
              onChange={(event) =>
                choose(event.target.value as keyof typeof models)
              }
            >
              {(Object.keys(models) as (keyof typeof models)[]).map((k) => (
                <option key={k} value={k}>
                  {k === "reply" ? "Vocaux du fil" : steps[k]} · {models[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Prise d’effet · heure de cet appareil
            <input name="effective" type="datetime-local" required />
          </label>
          <label>
            Source du tarif
            <select name="source">
              <option value="contract">Contrat</option>
              <option value="provider">Fournisseur</option>
              {mode === "test" && (
                <option value="simulation">Simulation</option>
              )}
            </select>
          </label>
          {prices[step].map(([key, label]) => (
            <Amount key={key} name={key} label={label + " (USD)"} />
          ))}
          {step === "transcription" && (
            <>
              <label>
                Minimum (ms)
                <input
                  required
                  type="number"
                  step={1}
                  min={0}
                  max={90000}
                  name="minimumMs"
                />
              </label>
              <label>
                Incrément (ms)
                <input
                  required
                  type="number"
                  step={1}
                  min={1}
                  max={90000}
                  name="incrementMs"
                />
              </label>
            </>
          )}
          <Amount name="maxUsd" label="Réservation par appel (USD)" />
          <Amount name="fx" label="Change en EUR pour 1 USD" />
          <label>
            Source du change (code)
            <input
              name="fxSource"
              required
              maxLength={64}
              pattern="[A-Za-z0-9._:\-]{1,64}"
            />
          </label>
          <button type="submit">Prévisualiser le tarif</button>
        </fieldset>
      </form>
      {error && (
        <p role="alert" className={s.warning}>
          Enregistrement impossible. Vérifiez le modèle, les prix, le change et
          la configuration, puis refaites l’aperçu.
        </p>
      )}
      {saved && (
        <p role="status">
          Tarif enregistré. Actualisez le rapport pour mettre à jour le
          simulateur.
        </p>
      )}
      {preview && (
        <div role="status">
          <Price price={preview.price} />
          <button type="button" disabled={busy} onClick={() => send()}>
            Confirmer le tarif en {mode === "test" ? "test" : "réel"}
          </button>
        </div>
      )}
      {rates.map((p) => (
        <Price key={p.model + p.effective} price={p} />
      ))}
    </details>
  );
}
