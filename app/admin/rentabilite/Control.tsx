"use client";
import { useCallback, useEffect, useState } from "react";
import s from "./Control.module.css";
const labels = {
  global: "Toute l’IA élève",
  text: "Texte et corrections",
  audio: "Dictée",
  voice: "Appels",
};
type Bucket = keyof typeof labels;
type Result = {
  mode: "test" | "live";
  caps: Record<Bucket, number>;
  rates: { voice?: number };
  status: {
    at: string;
    since: string;
    end: string;
    subscribers: number;
    activeRate: { effective: string } | null;
    rates: {
      effective: string;
      source: string;
      fx: number;
      input_price: number;
      cached_price: number;
      output_price: number;
      audio_price: number;
      transcript_price: number;
      credit_price: number;
    }[];
    unresolved: { id: string; model: string; at: string; amount: number }[];
    alerts: { bucket: Bucket; level: number }[];
    totals: {
      bucket: Bucket;
      spent: number;
      pending: number;
      unpaid: number;
    }[];
  };
  tickets: {
    id: string;
    subscription: string;
    received_at: string;
    state: string;
    terms: string;
    trail?: { at: string; decision: string; reference: string }[];
  }[];
};
const names: Record<string, string> = {
  pending: "Reçue",
  review: "À l’étude",
  refund_due: "À rembourser",
  refunded: "Remboursée",
  closed: "Clôturée",
};
const money = (n: number) =>
  (n / 1e6).toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 6,
  });
const date = (s: string | number) =>
  new Date(s).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  });
const fields = [
  ["fx", "µ€ pour 1 USD", 2000000],
  ["input", "Entrée texte", 400000],
  ["cached", "Entrée en cache", 400000],
  ["output", "Sortie texte", 1600000],
  ["audio", "Entrée audio", 3000000],
  ["transcript", "Sortie transcription", 5000000],
  ["credit", "µ€ par crédit ElevenLabs", 1000],
] as const;
export default function Control({ userId }: { userId: string }) {
  const [report, set] = useState<Result>();
  const [note, say] = useState("");
  const [busy, wait] = useState(false);
  const request = useCallback(
    async (body: object, signal?: AbortSignal) => {
      const res = await fetch("/api/admin/paco-control", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-studio-user": userId,
        },
        cache: "no-store",
        body: JSON.stringify(body),
        signal,
        redirect: "error",
      });
      if (!res.ok) throw Error();
      const data: Result = await res.json();
      return data;
    },
    [userId],
  );
  const errorMessage =
    "Vérification impossible. Contrôle les valeurs, l’installation et tes droits avant de réessayer.";
  useEffect(() => {
    const ctrl = new AbortController();
    void request({ action: "dashboard" }, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) set(data);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) say(errorMessage);
      });
    return () => ctrl.abort();
  }, [request]);
  const run = async (body: object) => {
    say("");
    wait(true);
    try {
      set(await request(body));
      say("Enregistrement effectué. Actualise le rapport pour le recalculer.");
    } catch {
      say(errorMessage);
    } finally {
      wait(false);
    }
  };
  if (!report) return <p role="status">{note || "Lecture des plafonds…"}</p>;
  const { status: d, tickets, caps, rates } = report;
  const elapsed = Math.max(1, Date.parse(d.at) - Date.parse(d.since));
  return (
    <div className={s.wrap}>
      <h3>Budget des élèves · {report.mode === "test" ? "Test" : "Réel"}</h3>
      <p>
        Mois de Paris en cours, au {date(d.at)}. Les réservations sans
        justificatif restent engagées après un échec.
      </p>
      <div className={s.grid}>
        {(Object.keys(labels) as Bucket[]).map((b) => {
          const rows = d.totals.filter(
            (row) => b === "global" || row.bucket === b,
          );
          const sum = (k: "spent" | "pending" | "unpaid") =>
            rows.reduce((n, r) => n + Number(r[k]), 0);
          const cap = caps[b],
            spent = sum("spent"),
            held = sum("pending"),
            free = sum("unpaid"),
            used = spent + held;
          const eta = used
            ? Date.parse(d.since) + (elapsed * cap) / used
            : Infinity;
          return (
            <article key={b}>
              <small>{labels[b]}</small>
              <strong>
                {cap
                  ? money(Math.max(0, cap - used)) + " disponibles"
                  : "Désactivé"}
              </strong>
              <p>
                {money(spent)} comptabilisés · {money(held)} en attente sur{" "}
                {money(cap)}
              </p>
              <p>
                Rythme de {money((used * 86400000) / elapsed)} par jour.{" "}
                {cap > 0 && eta < Date.parse(d.end)
                  ? "Risque de coupure le " + date(eta) + "."
                  : ""}
              </p>
              {cap > 0 && free * 2 >= cap && (
                <p>
                  Attention, les accès gratuits et d’essai mobilisent au moins
                  la moitié du budget.
                </p>
              )}
              {d.alerts
                .filter((a) => a.bucket === b)
                .map((a) => (
                  <b key={a.level}>Seuil franchi à {a.level} % </b>
                ))}
            </article>
          );
        })}
      </div>
      <p>
        Budget direct indicatif à étudier avant ouverture · 50 € par mois. Cette
        suggestion ne modifie aucun plafond.
      </p>
      <p>
        {rates.voice !== undefined
          ? "Capacité théorique pour " +
            d.subscribers +
            " abonnés à 20 min · " +
            money(rates.voice * d.subscribers * 20) +
            (rates.voice * d.subscribers * 20 >
            Math.min(caps.voice, caps.global)
              ? " · Budget insuffisant pour assurer toutes les minutes."
              : "")
          : "Capacité vocale à vérifier. Aucun tarif applicable."}
      </p>
      <p role="status">{note}</p>
      <details>
        <summary>
          Tarifs de calcul et change ·{" "}
          {d.activeRate
            ? "en vigueur depuis le " + date(d.activeRate.effective)
            : "à configurer"}
        </summary>
        <p>
          Prix OpenAI en microdollars par million de jetons. Un euro correspond
          à un million de micro-euros. Le coût d’un crédit couvert par un
          forfait déjà comptabilisé est nul. Toute valeur au-delà des tarifs
          maximums exige une révision du calcul de réservation.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run({
              action: "price",
              effective: new Date(String(f.get("effective"))).toISOString(),
              source: f.get("source"),
              covered: f.has("covered"),
              ...Object.fromEntries(fields.map(([k]) => [k, Number(f.get(k))])),
            });
          }}
        >
          <label>
            Prise d’effet · heure de cet appareil
            <input name="effective" type="datetime-local" required />
          </label>
          <label>
            Source
            <select name="source">
              <option value="contract">Contrat</option>
              <option value="provider">Fournisseur</option>
              {report.mode === "test" && (
                <option value="simulation">Simulation</option>
              )}
            </select>
          </label>
          {fields.map(([k, label, max]) => (
            <label key={k}>
              {label}
              <input
                required
                type="number"
                step={1}
                min={["cached", "credit"].includes(k) ? 0 : 1}
                max={max}
                name={k}
              />
            </label>
          ))}
          <label>
            <input type="checkbox" name="covered" /> Crédits ElevenLabs inclus
            dans un forfait déjà comptabilisé
          </label>
          <button disabled={busy}>Enregistrer une nouvelle version</button>
        </form>
        {d.rates.map((r) => (
          <p key={r.effective}>
            {date(r.effective)} · {r.source} · 1 USD = {money(r.fx)} · texte{" "}
            {r.input_price}/{r.cached_price}/{r.output_price} · audio{" "}
            {r.audio_price}/{r.transcript_price} · voix {money(r.credit_price)}{" "}
            par crédit
          </p>
        ))}
      </details>
      <details>
        <summary>Rapprocher les 50 dernières opérations en attente</summary>
        <p>
          Utilise uniquement le relevé vérifié du fournisseur. Un montant
          confirmé remplace l’estimation de cette opération.
        </p>
        {d.unresolved.map((k) => (
          <form
            key={k.id}
            onSubmit={(e) => {
              e.preventDefault();
              void run({
                action: "reconcile",
                id: k.id,
                actual: Number(new FormData(e.currentTarget).get("actual")),
                confirm: true,
              });
            }}
          >
            <p>
              {date(k.at)} · {k.model} · {k.id} · {money(k.amount)}
            </p>
            <label>
              Coût réel en µ€
              <input
                type="number"
                name="actual"
                required
                min={0}
                step={1}
                max={1000000000}
              />
            </label>
            <label>
              <input required type="checkbox" /> Montant vérifié
            </label>
            <button disabled={busy}>Confirmer le coût</button>
          </form>
        ))}
      </details>
      <details>
        <summary>
          Demandes de rétractation ·{" "}
          {
            tickets.filter((x) => !["closed", "refunded"].includes(x.state))
              .length
          }{" "}
          à traiter
        </summary>
        <p>
          Vérifier le contrat et le droit applicable avant toute décision.
          Enregistrer ici les actions réalisées. Cette page ne déclenche aucun
          remboursement ni changement de contrat chez Stripe.
        </p>
        {tickets.map((k) => (
          <article key={k.id}>
            <strong>
              {date(k.received_at)} · {names[k.state]}
            </strong>
            <p>
              {k.id} · {k.subscription} · CGV {k.terms}
            </p>
            {k.trail?.map((line) => (
              <p key={line.at}>
                {date(line.at)} · {names[line.decision]} · {line.reference}
              </p>
            ))}
            {!["refunded", "closed"].includes(k.state) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run({
                    action: "decide",
                    id: k.id,
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    confirm: true,
                  });
                }}
              >
                <label>
                  Suivi
                  <select name="decision">
                    {(k.state === "refund_due"
                      ? ["refunded"]
                      : ["review", "refund_due", "closed"]
                    )
                      .filter((v) => v !== k.state)
                      .map((v) => (
                        <option key={v} value={v}>
                          {names[v]}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  {k.state === "refund_due"
                    ? "Référence Stripe re_…"
                    : "Référence de traitement"}
                  <input name="proof" required pattern="[A-Za-z0-9_\-]{3,90}" />
                </label>
                <label>
                  <input type="checkbox" required /> Action vérifiée
                </label>
                <button disabled={busy}>Enregistrer le suivi</button>
              </form>
            )}
          </article>
        ))}
      </details>
    </div>
  );
}
