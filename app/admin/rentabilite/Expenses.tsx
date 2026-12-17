"use client";
import { useState, type FormEvent } from "react";
import {
  categories,
  commands,
  marketingHeader,
  marketingExpenses,
  scaled,
  type Command,
  type Charge,
} from "@/lib/profit/journal";
import type { Dashboard } from "@/lib/profit/dashboard";
import { date } from "./Overview";
import s from "./panel.module.css";

type Props = {
  userId: string;
  data: Dashboard;
  submit: (value: Command) => Promise<number>;
  refresh: () => Promise<void>;
};
type Kind = "expense" | "rate" | "import";
type Step = { action: "dry-run" | "sync"; cursor?: string };

function Sync({ userId, data, refresh }: Props) {
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  async function lookup(next: Step) {
    if (busy || (next.action === "sync" && !confirmed)) return;
    setBusy(true);
    try {
      const reply = await fetch("/api/admin/reconcile", {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        headers: {
          "x-studio-user": userId,
          "content-type": "application/json",
        },
        body: JSON.stringify(next),
      });
      if (!reply.ok) throw Error();
      const result = await reply.json();
      setMessage(
        (next.action === "sync" ? "Synchronisation" : "Simulation") +
          " · " +
          result.customers +
          " clients, " +
          result.invoices +
          " factures, " +
          result.changes +
          " modifications, " +
          result.pending +
          " en attente. " +
          (result.next ? "Il reste des pages." : "Parcours terminé."),
      );
      setStep(
        result.next ? { action: next.action, cursor: result.next } : null,
      );
      if (next.action === "sync") await refresh();
    } catch {
      setMessage(
        "Rapprochement indisponible. Vérifiez le compte Stripe et réessayez cette page.",
      );
      setStep(next);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.block}>
      <h2>Rapprochement des ventes</h2>
      <p>
        {data.pending ?? "?"} événements à traiter · {data.alerts ?? "?"}{" "}
        alertes à examiner. Dernière mise à jour{" "}
        {data.lastSync ? date(data.lastSync, true) : "inconnue"}.
      </p>
      <p className={s.note}>
        Lecture de Stripe par lots de cinq clients. La synchronisation applique
        les écarts au registre financier Mon Mono.
      </p>
      <label className={s.check}>
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />{" "}
        Autoriser la mise à jour du registre{" "}
        {data.mode === "test" ? "de test" : "réel"}
      </label>
      <div className={s.controls}>
        <button
          className={s.outline}
          type="button"
          disabled={busy}
          onClick={() => lookup({ action: "dry-run" })}
        >
          Simuler la reprise
        </button>
        <button
          className={s.outline}
          type="button"
          disabled={busy || !confirmed}
          onClick={() => lookup({ action: "sync" })}
        >
          Synchroniser
        </button>
        {step && (
          <button
            className={s.action}
            type="button"
            disabled={busy || (step.action === "sync" && !confirmed)}
            onClick={() => lookup(step)}
          >
            Poursuivre la{" "}
            {step.action === "sync" ? "synchronisation" : "simulation"}
          </button>
        )}
      </div>
      <p role="status">{busy ? "Lecture en cours…" : message}</p>
    </section>
  );
}
export default function Expenses(props: Props) {
  const { data, submit } = props;
  const [kind, setKind] = useState<Kind>("expense");
  const [category, setCategory] = useState<Charge["category"]>("fixed");
  const [basis, setBasis] = useState("HT");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  function clear() {
    setStatus("");
    setCategory("fixed");
    setBasis("HT");
  }
  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const payload = new FormData(form);
    function field(key: string) {
      return String(payload.get(key) ?? "").trim();
    }
    setBusy(true);
    setStatus("");
    try {
      const day = field("day"),
        source = field("source");
      const cmd = commands.parse(
        kind === "import"
          ? { kind, csv: field("csv") }
          : kind === "rate"
            ? {
                kind,
                details: { day, source, micros: scaled(field("rate"), 6) },
              }
            : {
                kind,
                details: {
                  day,
                  source,
                  category,
                  basis,
                  months: Number(field("months")),
                  currency: field("currency"),
                  cents: scaled(field("amount"), 2),
                  netCents: field("ht") ? scaled(field("ht"), 2) : null,
                  channel: field("channel").toLowerCase() || null,
                  includesVoice: payload.has("cover"),
                },
              },
      );
      if (cmd.kind === "import") marketingExpenses(cmd.csv);
      const count = await submit(cmd);
      form.reset();
      clear();
      setStatus(
        count
          ? count + " ajout(s) au registre."
          : "Ces lignes figurent déjà dans le registre.",
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      setStatus(
        /^(Référence|Session|Enregistrement)/.test(reason)
          ? reason
          : "Vérifiez les dates, les montants, la référence et le format du fichier. Aucun ajout.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Sync {...props} />
      <section className={s.block}>
        <h2>Journal des charges</h2>
        <p className={s.note}>
          Ajoutez les dépenses avec une référence de pièce unique par jour. Pour
          une dépense ponctuelle, laissez une seule échéance. Le registre
          conserve chaque saisie. Les appels IA et la production du Studio sont
          comptabilisés automatiquement. Pour éviter les doublons, excluez les
          recharges de crédits et les factures qui les couvrent déjà.
        </p>
        <form onSubmit={post} className={s.form}>
          <label>
            Écriture
            <select
              value={kind}
              onChange={(e) => {
                clear();
                setKind(e.target.value as Kind);
              }}
            >
              <option value="expense">Dépense</option>
              <option value="rate">Taux de change</option>
              <option value="import">Import CSV acquisition</option>
            </select>
          </label>
          {kind !== "import" && (
            <>
              <label>
                Date d’effet
                <input
                  type="date"
                  min="2000-01-01"
                  max="2099-12-31"
                  required
                  name="day"
                  defaultValue={data.window.today}
                />
              </label>
              <label>
                Source ou référence
                <input
                  name="source"
                  placeholder="Facture ABC-012"
                  required
                  maxLength={90}
                />
              </label>
            </>
          )}
          {kind === "expense" && (
            <>
              <label>
                Catégorie
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as Charge["category"])
                  }
                >
                  {Object.entries(categories).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {category === "advertising" && (
                <label>
                  Canal
                  <input
                    name="channel"
                    placeholder="meta"
                    maxLength={41}
                    required
                  />
                </label>
              )}
              <label>
                Montant par échéance
                <input
                  name="amount"
                  inputMode="decimal"
                  placeholder="0,00"
                  required
                />
              </label>
              <label>
                Devise
                <select name="currency">
                  <option>EUR</option>
                  <option>USD</option>
                </select>
              </label>
              <label>
                Base
                <select
                  value={basis}
                  onChange={(e) => setBasis(e.target.value)}
                >
                  <option>HT</option>
                  <option>TTC</option>
                </select>
              </label>
              {basis === "TTC" && (
                <label>
                  HT si connu
                  <input
                    name="ht"
                    inputMode="decimal"
                    placeholder="À compléter"
                  />
                </label>
              )}
              <label>
                Échéances mensuelles
                <input
                  name="months"
                  type="number"
                  defaultValue={1}
                  min={1}
                  max={120}
                  required
                />
              </label>
              {category === "studio" && (
                <label className={s.check}>
                  <input type="checkbox" name="cover" /> Ce forfait inclut
                  toutes les synthèses vocales Studio pendant ces mois.
                </label>
              )}
            </>
          )}
          {kind === "rate" && (
            <label>
              Euros pour 1 USD
              <input
                name="rate"
                inputMode="decimal"
                required
                placeholder="6 décimales au plus"
              />
            </label>
          )}
          {kind === "import" && (
            <div className={s.wide}>
              <label>
                CSV acquisition · 200 lignes au plus
                <textarea
                  name="csv"
                  required
                  rows={6}
                  defaultValue={marketingHeader + "\n"}
                />
              </label>
              <p>
                Collez les dépenses, une par ligne, sans guillemets. Laissez
                vide le dernier champ pour une facture HT. Exemple{" "}
                <code>2026-12-03;meta;PUB-123;EUR;HT;35,00;</code>
              </p>
            </div>
          )}
          <label className={s.check}>
            <input type="checkbox" required /> Je confirme les références et les
            montants.
          </label>
          <button type="submit" className={s.action} disabled={busy}>
            {busy ? "Ajout…" : "Inscrire au journal"}
          </button>
        </form>
        <p role="status">{status}</p>
        <details>
          <summary>Historique · {data.journal.length} écritures</summary>
          <ul className={s.history}>
            {data.journal.map((row) => (
              <li key={row.kind + row.details.day + row.details.source}>
                <strong>
                  {row.details.day} · {row.details.source}
                </strong>
                {row.kind === "rate" ? (
                  <span>
                    1 USD ={" "}
                    {(row.details.micros / 1e6).toLocaleString("fr-FR", {
                      maximumFractionDigits: 6,
                    })}{" "}
                    €
                  </span>
                ) : (
                  <span>
                    {categories[row.details.category]} {row.details.channel} ·{" "}
                    {(row.details.cents / 100).toLocaleString("fr-FR")}{" "}
                    {row.details.currency} {row.details.basis} ×{" "}
                    {row.details.months}
                    {row.details.includesVoice ? " · voix Studio incluse" : ""}
                  </span>
                )}
                <small>Saisie du {date(row.recorded, true)}</small>
              </li>
            ))}
          </ul>
        </details>
      </section>
    </>
  );
}
