"use client";
import { useCallback, useEffect, useState } from "react";
import s from "./Control.module.css";
import type {
  GatewayDiagnostic,
  GatewayPrice,
  GatewayHistory,
} from "@/lib/ai/ledger-contracts";
import { Diagnostics, Rates, Reconcile, controlRequest } from "./Gateway";
import type { Session } from "./learner-ui";
const labels = {
  global: "Toute l’IA élève",
  text: "Texte et corrections",
  audio: "Dictée",
  voice: "Appels",
};
type Bucket = keyof typeof labels;
export type ControlReport = {
  diagnostics: GatewayDiagnostic[];
  mode: "test" | "live";
  caps: Record<Bucket, number>;
  rates: { voice?: number };
  status: {
    at: string;
    since: string;
    end: string;
    subscribers: number;
    rates: GatewayPrice[];
    history: GatewayHistory[];
    unresolved: {
      model: string;
      at: string;
      amount: number;
      reason: string;
      tries: number;
    }[];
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
const money = (n: number | null) =>
  n === null
    ? "—"
    : (n / 1e6).toLocaleString("fr-FR", {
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
const actions = {
  retry: "Nouvelle tentative",
  reconcile: "Rapprochement",
  correction: "Correction",
};
export default function Control({ userId, expired }: Session) {
  const session = { userId, expired };
  const [report, set] = useState<ControlReport>();
  const [note, say] = useState("");
  const [busy, wait] = useState(false);
  const request = useCallback(
    (body: object, signal?: AbortSignal) =>
      controlRequest<ControlReport>({ userId, expired }, body, signal),
    [userId, expired],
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
  const run = async (
    body: object,
    message = "Enregistrement effectué. Actualise le rapport pour le recalculer.",
  ) => {
    say("");
    wait(true);
    try {
      set(await request(body));
      say(message);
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
      <Diagnostics rows={report.diagnostics ?? []} />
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
      <Rates
        session={session}
        mode={report.mode}
        rates={d.rates}
        confirmed={set}
      />
      <Reconcile
        session={session}
        onDone={() => run({ action: "dashboard" }, "Historique actualisé.")}
      />
      <details>
        <summary>Historique des rapprochements IA</summary>
        {!d.history?.length && <p>Aucun rapprochement enregistré.</p>}
        {d.history?.map((row, i) => (
          <p key={i}>
            {date(row.at)} · {actions[row.action]} · {row.reason} ·{" "}
            {money(row.prior)} → {money(row.actual)}
          </p>
        ))}
        <h4>Opérations en attente</h4>
        {!d.unresolved.length && <p>Aucune opération à traiter.</p>}
        {d.unresolved.map((row, i) => (
          <p key={i}>
            {date(row.at)} · {row.model} · {money(row.amount)} · {row.reason} ·{" "}
            {row.tries} essais
          </p>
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
