"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Calculator,
  ChartNoAxesCombined,
  ChevronRight,
  Download,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  Wallet,
} from "lucide-react";
import { codes, catalogue } from "@/lib/billing/catalogue";
import type { Dashboard } from "@/lib/profit/dashboard";
import type { Command } from "@/lib/profit/journal";
import type { Scenario } from "@/lib/profit/simulator";
import { Highlights, Overview, Acquisition, date } from "./Overview";
import Simulator from "./Simulator";
import Expenses from "./Expenses";
import Control from "./Control";
import Learners from "./Learners";
import s from "./panel.module.css";

const endpoint = "/api/admin/rentabilite";
const tabs = [
  { name: "Vue d’ensemble", icon: TrendingUp },
  { name: "IA par élève", icon: ChartNoAxesCombined },
  { name: "Acquisition et fidélisation", icon: UsersRound },
  { name: "Simulateur", icon: Calculator },
  { name: "Coûts et alertes", icon: Wallet },
];
// Retain non-identifying filter settings for this tab, never reports or references.
const filterKey = "monmono:rentabilite";
function selected(value: string, names: string[]) {
  const params = new URLSearchParams(value);
  return new URLSearchParams(
    [...params.entries()].filter(([name]) => names.includes(name)),
  ).toString();
}
function Filter({
  data,
  apply,
}: {
  data: Dashboard;
  apply: (value: string) => void;
}) {
  const [span, setSpan] = useState<string>(data.input.span);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget))
      if (value) url.set(name, String(value));
    apply(url.toString());
  }
  return (
    <form className={s.filters} onSubmit={submit}>
      <label>
        Période
        <select
          value={span}
          name="span"
          onChange={(e) => setSpan(e.target.value)}
        >
          <option value="month">Mois en cours</option>
          <option value="week">7 derniers jours</option>
          <option value="30d">30 derniers jours</option>
          <option value="previous">Mois précédent</option>
          <option value="custom">Dates libres</option>
        </select>
      </label>
      {span === "custom" && (
        <>
          <label>
            Du
            <input
              name="from"
              type="date"
              min="2000-01-01"
              max={data.window.today}
              defaultValue={data.window.from}
              required
            />
          </label>
          <label>
            Au inclus
            <input
              name="to"
              type="date"
              min="2000-01-01"
              max={data.window.today}
              defaultValue={data.window.to}
              required
            />
          </label>
        </>
      )}
      <label>
        Offre
        <select name="offer" defaultValue={data.input.offer}>
          <option value="">Toutes les offres</option>
          {codes.map((k) => (
            <option key={k} value={k}>
              {catalogue[k].label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Canal
        <select
          name="channel"
          disabled={!data.channels.length}
          defaultValue={data.input.channel}
        >
          <option value="">
            {data.channels.length ? "Tous les canaux" : "Non attribué"}
          </option>
          {data.channels.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </label>
      <button className={s.action} type="submit">
        Appliquer <ChevronRight size={17} aria-hidden />
      </button>
    </form>
  );
}

export default function Panel({ userId }: { userId: string }) {
  const [tab, setTab] = useState(0);
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(true);
  const [query, setQuery] = useState("");
  const [learnerQuery, setLearnerQuery] = useState("");
  const latest = useRef(0);
  const expired = useCallback(() => {
    latest.current++;
    setPending(false);
    setData(null);
    setError("Accès interrompu. Vérifiez la session.");
  }, []);
  const load = useCallback(
    async (q: string, signal?: AbortSignal) => {
      const n = ++latest.current;
      setPending(true);
      setError("");
      try {
        const res = await fetch(endpoint + "?" + q, {
          cache: "no-store",
          redirect: "error",
          signal,
          headers: { "x-studio-user": userId },
        });
        if (!res.ok) {
          if (
            n === latest.current &&
            !signal?.aborted &&
            (res.status === 401 || res.status === 403)
          )
            setData(null);
          throw Error(
            res.status === 400
              ? "Vérifiez les dates et le canal, sur 24 mois au plus."
              : "La lecture a échoué. Vérifiez la session et les sources de données.",
          );
        }
        const next = await res.json();
        if (n === latest.current && !signal?.aborted) {
          setData(next);
          setQuery(q);
        }
      } catch (e) {
        if (n === latest.current && !signal?.aborted)
          setError(
            e instanceof Error && e.message.startsWith("Vérifiez")
              ? e.message
              : "Le tableau ne peut pas être actualisé. Vérifiez votre accès.",
          );
      } finally {
        if (n === latest.current && !signal?.aborted) setPending(false);
      }
    },
    [userId],
  );
  useEffect(() => {
    const c = new AbortController();
    const refresh = () => {
      let filters = "";
      try {
        const saved = sessionStorage.getItem(filterKey) || "";
        filters = selected(saved, ["span", "from", "to", "offer", "channel"]);
        setLearnerQuery(
          selected(saved, [
            "tier",
            "feature",
            "model",
            "state",
            "sort",
            "order",
          ]),
        );
        sessionStorage.removeItem(filterKey);
      } catch {
        // Storage is optional in private browsing.
      }
      void load(filters, c.signal);
    };
    const id = window.setTimeout(refresh, 0);
    return () => {
      clearTimeout(id);
      c.abort();
    };
  }, [load]);
  useEffect(() => {
    if (!data) return;
    try {
      const safe = selected(learnerQuery, [
        "tier",
        "feature",
        "model",
        "state",
        "sort",
        "order",
      ]);
      sessionStorage.setItem(
        filterKey,
        [query, safe].filter(Boolean).join("&"),
      );
    } catch {
      // The current selection also survives tab changes in memory.
    }
  }, [data, query, learnerQuery]);
  function openLearners(tier: string) {
    setLearnerQuery(tier === "free" ? "" : "tier=" + tier);
    setTab(1);
    document.getElementById("ia-eleves")?.focus();
  }
  async function command(body: Command): Promise<number> {
    const res = await fetch(endpoint, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      headers: { "x-studio-user": userId, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 403 || res.status === 401) {
      setData(null);
      setError("Accès interrompu.");
      throw Error("Session modifiée.");
    }
    if (!res.ok)
      throw Error(
        res.status === 409
          ? "Référence déjà utilisée avec un autre montant. Vérifiez le justificatif."
          : "Enregistrement impossible. Vérifiez la saisie et le journal.",
      );
    const { inserted } = await res.json();
    await load(query);
    return inserted;
  }
  async function saveAction(name: string, scenario: Scenario) {
    await command({ kind: "scenario", reference: name, details: scenario });
  }
  const mix = data?.current.offers.map((o) => o.active) as
    [number, number, number] | undefined;
  const rows = data?.current;
  return (
    <main className={s.page}>
      <header className={s.top}>
        <div className={s.bar}>
          <a href="/admin">
            <ArrowLeft size={17} aria-hidden /> Mon Mono
          </a>
          <span>
            <ShieldCheck size={17} aria-hidden /> Administration
          </span>
          <a href="/admin/studio-paco">
            Studio Paco <ArrowUpRight size={17} aria-hidden />
          </a>
        </div>
      </header>
      <div className={s.content}>
        <div className={s.title}>
          <div>
            <div className={s.heading}>
              <h1>Rentabilité</h1>
              {data && (
                <span className={data.mode === "test" ? s.test : s.live}>
                  {data.mode === "test" ? "Test" : "Réel"}
                </span>
              )}
            </div>
            {data && (
              <p className={s.note}>
                Actualisé le {date(data.updatedAt, true)} · Paris
              </p>
            )}
          </div>
          <div className={s.controls}>
            <button
              className={s.outline}
              type="button"
              disabled={pending}
              onClick={() => load(query)}
            >
              <RefreshCw size={17} aria-hidden /> Actualiser
            </button>
            {data && tab !== 1 && !data.failures.length && (
              <a
                className={s.outline}
                href={endpoint + "?format=csv&" + query}
                download
              >
                <Download size={17} aria-hidden /> Export CSV
              </a>
            )}
          </div>
        </div>
        {error && (
          <p role="alert" className={s.warning}>
            {error}
          </p>
        )}
        {pending && (
          <p role="status" className={s.note}>
            Actualisation du relevé…
          </p>
        )}
        {data && rows && (
          <>
            <nav className={s.tabs} aria-label="Vues du tableau">
              {tabs.map(({ name, icon: Icon }, i) => (
                <button
                  type="button"
                  key={name}
                  id={i === 1 ? "ia-eleves" : undefined}
                  onClick={() => setTab(i)}
                  aria-pressed={tab === i}
                >
                  <Icon size={17} aria-hidden />
                  {name}
                </button>
              ))}
            </nav>
            {tab <= 2 && (
              <Filter
                key={query}
                data={data}
                apply={(value) => {
                  const criteria = new URLSearchParams(learnerQuery);
                  criteria.delete("page");
                  setLearnerQuery(criteria.toString());
                  void load(value);
                }}
              />
            )}
            {data.failures.length > 0 && (
              <p className={s.warning} role="alert">
                Lecture incomplète · {data.failures.join(", ")}. Les totaux et
                l’export sont suspendus.
              </p>
            )}
            {(tab === 0 || tab === 2) && (
              <>
                <div className={s.status}>
                  <span>
                    Du {date(data.window.current.start)} au{" "}
                    {date(data.window.current.end, true)}{" "}
                    {data.window.partial ? "· en cours" : "· fin exclue"}
                  </span>
                  <span>
                    Rapprochement{" "}
                    {data.lastSync
                      ? "du " + date(data.lastSync, true)
                      : "à effectuer"}{" "}
                    · {data.pending ?? "?"} en attente
                  </span>
                </div>
                {!data.failures.length && (
                  <>
                    {tab === 0 && <Highlights data={data} />}
                    {!!rows.incomplete.length && (
                      <details className={s.warning}>
                        <summary>
                          Couverture partielle · {rows.incomplete.length} point
                          {rows.incomplete.length > 1 ? "s" : ""} à vérifier
                        </summary>
                        <ul>
                          {rows.incomplete.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {tab === 0 ? (
                      <Overview data={data} openLearners={openLearners} />
                    ) : (
                      <Acquisition data={data} />
                    )}
                  </>
                )}
              </>
            )}
            {tab === 1 && !data.failures.length && (
              <Learners
                data={data}
                userId={userId}
                expired={expired}
                pending={pending || !!error}
                query={query}
                filters={learnerQuery}
                apply={setLearnerQuery}
                reload={() => load(query)}
              />
            )}
            {tab === 3 && (
              <section className={s.simulation}>
                <Simulator
                  mix={
                    data.failures.length || !data.coverageStart || !rows.active
                      ? undefined
                      : mix
                  }
                  tariffs={data.tariffs}
                  variants={data.variants}
                  saveAction={saveAction}
                />
              </section>
            )}
            {tab === 4 && (
              <>
                <Expenses
                  userId={userId}
                  data={data}
                  submit={command}
                  refresh={() => load(query)}
                />
                <Control userId={userId} expired={expired} />
              </>
            )}
            <footer className={s.foot}>
              Données réservées aux administrateurs ·{" "}
              {data.mode === "test"
                ? "Environnement de test, aucune vente réelle."
                : "Estimations de gestion à rapprocher avec la comptabilité."}{" "}
              {data.coverageStart
                ? "Historique Stripe depuis le " +
                  date(data.coverageStart) +
                  "."
                : "Début de couverture Stripe à confirmer."}
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
