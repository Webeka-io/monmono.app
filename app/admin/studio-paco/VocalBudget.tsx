import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AudioLines, CircleStop, Play, RefreshCw } from "lucide-react";
import type { VoiceSummary } from "@/app/api/studio-paco/vocal/data";
import { Modal, useStudio, when } from "./common";

type Action = "dashboard" | "stop" | "resume";
const modeNames = {
  off: "Appels désactivés",
  mock: "Simulation locale",
  test: "Essai privé",
  live: "Production",
};
const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 6,
});
const amount = (micros: number) => euros.format(micros / 1_000_000);
const duration = (seconds: number) =>
  Math.floor(seconds / 60).toLocaleString("fr-FR") +
  " min " +
  String(seconds % 60).padStart(2, "0") +
  " s";

function Alerts({ values, period }: { values: number[]; period: string }) {
  return (
    <div className="row vocal-alerts">
      <small>Alertes du {period}</small>
      {[80, 90, 100].map((level) => (
        <span
          key={level}
          className={
            "badge " +
            (values.includes(level) ? (level === 100 ? "bad" : "wait") : "")
          }
        >
          {level} % {values.includes(level) ? "franchi" : ""}
        </span>
      ))}
    </div>
  );
}

export function VoiceReadout({ data }: { data: VoiceSummary }) {
  const { dashboard: d, monthly, daily, premiumReserve } = data;
  const committed = d.confirmed + d.reserved;
  const today = d.dayConfirmed + d.dayReserved;
  const available = monthly ? Math.max(0, monthly - committed) : 0;
  const todayLeft = daily === null ? null : Math.max(0, daily - today);
  const usable = Math.min(available, todayLeft ?? available);
  const risk =
    !!premiumReserve &&
    (usable < premiumReserve ||
      (monthly && committed * 100 >= 80 * monthly) ||
      (daily && today * 100 >= 80 * daily));
  const missing = premiumReserve === null;
  const remote = data.mode === "test" || data.mode === "live";
  const percent = monthly ? Math.floor((committed * 1000) / monthly) / 10 : 0;
  return (
    <>
      <div className="row spread">
        <div className="row">
          <span className={"badge " + (remote && !data.ready ? "bad" : "info")}>
            {modeNames[data.mode]}
          </span>
          {d.stopped && (
            <span className="badge bad">Arrêt d’urgence actif</span>
          )}
        </div>
        <small>Relevé du {when(data.checkedAt)} · Paris</small>
      </div>
      {data.mode === "mock" && (
        <p className="notice">
          Montants et appels simulés. Aucune dépense réelle.
        </p>
      )}
      {remote && !data.ready && (
        <p className="error">
          Appels réels bloqués. Vérifie les accès Gateway, les plafonds et la
          voix privée dans Rentabilité.
        </p>
      )}
      <p>
        Pour les dépenses Gateway, consulte Rentabilité → IA par élève. Les
        montants de connexion protègent le budget voix et ne sont pas à ajouter
        aux coûts des étapes.
      </p>
      {data.direct === null && (
        <p className="warn">
          Historique du financement direct temporairement indisponible.
        </p>
      )}
      {data.direct && (
        <section className="stack tight">
          <h3>Historique du financement direct</h3>
          <p>
            Jusqu’au{" "}
            {new Date(data.direct.until + "T12:00Z").toLocaleDateString(
              "fr-FR",
              { dateStyle: "long", timeZone: "Europe/Paris" },
            )}
            , essais compris. Les provisions couvrent le coût maximal de chaque
            requête, même en cas d’interruption. Le fournisseur peut facturer
            moins.
          </p>
          <div className="vocal-amounts">
            <div>
              <small>OpenAI · écrit et voix</small>
              <strong>
                {(data.direct.used.openai / 1e6).toLocaleString("fr-FR", {
                  maximumFractionDigits: 6,
                })}{" "}
                / {data.direct.cap.openai / 1e6} $US
              </strong>
            </div>
            <div>
              <small>ElevenLabs · appels</small>
              <strong>
                {data.direct.used.eleven} / {data.direct.cap.eleven} crédits
              </strong>
            </div>
            <div>
              <small>Part des appels · deux services inclus</small>
              <strong>
                {amount(data.direct.used.voice)} /{" "}
                {amount(data.direct.cap.voice)}
              </strong>
            </div>
          </div>
          <p>
            Ce crédit ne finance aucun appel Gateway. Le suivi mensuel
            ci-dessous valorise séparément le temps de connexion pour limiter
            les appels simultanés. Il ne faut pas additionner ces montants.
          </p>
        </section>
      )}
      {d.incident && (
        <p className="error" role="alert">
          Incident de facturation. Contrôle les tarifs et les relevés du
          prestataire, puis rapproche les provisions en attente avant de lever
          l’arrêt.
        </p>
      )}
      {missing ? (
        <p className="warn">
          Coût indisponible. Vérifie le plafond mensuel, le plafond quotidien
          éventuel et les tarifs maximaux. Les appels facturables sont bloqués.
        </p>
      ) : !usable ? (
        <p className="error" role="alert">
          Plafond {available ? "quotidien" : "mensuel"} atteint. Les nouveaux
          appels sont bloqués, y compris pour les abonnés Premium. Leurs minutes
          restantes sont conservées.
        </p>
      ) : risk ? (
        <p className="warn" role="status">
          Risque de coupure pour les abonnés Premium.{" "}
          {usable < premiumReserve
            ? "Le solde ne couvre plus la réservation maximale d’un appel Premium."
            : "Au moins 80 % du plafond est engagé."}{" "}
          Le plafond ne sera pas relevé automatiquement.
        </p>
      ) : null}
      <div className="vocal-amounts">
        <div>
          <small>Plafond mensuel</small>
          <strong>
            {monthly === null ? "Non configuré" : amount(monthly)}
          </strong>
        </div>
        <div>
          <small>Temps de connexion valorisé</small>
          <strong>{amount(d.confirmed)}</strong>
        </div>
        <div>
          <small>Montant réservé</small>
          <strong>{amount(d.reserved)}</strong>
        </div>
        <div>
          <small>Disponible ce mois</small>
          <strong>{missing ? "Indisponible" : amount(d.available)}</strong>
        </div>
      </div>
      {!!monthly && (
        <div className="stack tight">
          <div className="row spread">
            <strong>{amount(committed)} engagés</strong>
            <small>{percent.toLocaleString("fr-FR")} % du mois</small>
          </div>
          <progress
            aria-label="Budget mensuel engagé"
            value={Math.min(monthly, committed)}
            max={monthly}
          />
          <Alerts values={d.alerts} period="mois" />
        </div>
      )}
      <div className="fields rule">
        <div className="stack tight">
          <h3>Aujourd’hui</h3>
          <p>
            Plafond quotidien ·{" "}
            {daily === null ? "non configuré" : amount(daily)}
          </p>
          <p>
            {amount(d.dayConfirmed)} confirmés · {amount(d.dayReserved)}{" "}
            réservés
          </p>
          {todayLeft !== null && (
            <>
              <strong>
                Disponible aujourd’hui ·{" "}
                {missing ? "indisponible" : amount(usable)}
              </strong>
              <Alerts values={d.dayAlerts ?? []} period="jour" />
            </>
          )}
        </div>
        <div className="stack tight">
          <h3>Minutes utilisées ce mois</h3>
          <dl className="stack tight">
            {(
              [
                ["Gratuit", d.seconds.free],
                ["Premium", d.seconds.premium],
                ["Pilote", d.seconds.pilot],
              ] as const
            ).map(([name, value]) => (
              <div className="row spread" key={name}>
                <dt>{name}</dt>
                <dd>{duration(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="stack tight rule">
        <p>
          Appels en cours ·{" "}
          {missing
            ? "coût indisponible"
            : amount(d.estimated) +
              " estimés, déjà couverts par les réservations"}
        </p>
        <div className="row">
          <span>Échecs du mois · {d.failures}</span>
          <span className={d.pending ? "badge wait" : ""}>
            Provisions à rapprocher · {d.pending}
          </span>
        </div>
        <small>
          Les seuils sont enregistrés une fois par période, même si une
          réservation est libérée. Les plafonds collectifs se renouvellent à
          minuit à Paris, indépendamment des crédits élèves.
        </small>
      </div>
    </>
  );
}

export function VocalBudget() {
  const { s } = useStudio();
  const [data, setData] = useState<VoiceSummary>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, ask] = useState<"stop" | "resume">();
  const inflight = useRef<AbortController | null>(null);
  const locked = useRef(false);
  async function send(action: Action) {
    if (locked.current || (action === "dashboard" && inflight.current)) return;
    inflight.current?.abort();
    const request = new AbortController();
    inflight.current = request;
    const change = action !== "dashboard";
    if (change) {
      locked.current = true;
      ask(undefined);
      setBusy(true);
      setStatus("");
    }
    try {
      const response = await fetch("/api/studio-paco/vocal", {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          "x-studio-user": s.userId,
        },
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
        body: JSON.stringify(change ? { action, confirmed: true } : { action }),
      });
      if (!response.ok) throw Error();
      const next: VoiceSummary = await response.json();
      if (request.signal.aborted) return;
      setData(next);
      setError("");
      setStatus("");
      if (change) {
        if (next.dashboard.stopped !== (action === "stop"))
          setError(
            "Action refusée. Contrôle les plafonds, les tarifs et les provisions en attente.",
          );
        else
          setStatus(
            action === "stop"
              ? "Arrêt enregistré. Les nouveaux appels sont bloqués."
              : "Arrêt levé. Le mode et les plafonds restent inchangés.",
          );
      }
    } catch {
      if (request.signal.aborted) return;
      setData(undefined);
      setStatus("");
      setError(
        change
          ? "Résultat inconnu. Actualise le budget et contrôle les appels chez le prestataire."
          : "Budget inaccessible. Vérifie ton accès et le service vocal, puis actualise.",
      );
    } finally {
      if (inflight.current === request) {
        inflight.current = null;
        locked.current = false;
        if (!request.signal.aborted) setBusy(false);
      }
    }
  }
  const read = useEffectEvent(() => {
    if (!document.hidden && !confirm) void send("dashboard");
  });
  useEffect(() => {
    const now = setTimeout(() => read(), 0);
    const timer = setInterval(() => read(), 30_000);
    const visible = () => read();
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(now);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      inflight.current?.abort();
      inflight.current = null;
    };
  }, []);
  const stopped = data?.dashboard.stopped;
  return (
    <section
      className="card stack vocal-budget"
      aria-labelledby="vocal-heading"
      aria-busy={busy}
    >
      <div className="row spread">
        <h2 id="vocal-heading">
          <AudioLines size={22} /> Budget Paco Vocal
        </h2>
        <div className="row">
          <button disabled={busy} onClick={() => send("dashboard")}>
            <RefreshCw /> Actualiser le budget
          </button>
          {stopped ? (
            <button disabled={busy} onClick={() => ask("resume")}>
              <Play /> Lever l’arrêt
            </button>
          ) : (
            <button
              className="danger"
              disabled={busy}
              onClick={() => ask("stop")}
            >
              <CircleStop /> Arrêt d’urgence vocal
            </button>
          )}
        </div>
      </div>
      <p>
        Conversations en direct, toutes formules confondues. La dictée et la
        fabrication des vidéos ont leurs propres budgets.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {status && (
        <p className="notice" role="status">
          {status}
        </p>
      )}
      {!data && !error && <p role="status">Lecture du budget vocal…</p>}
      {data && <VoiceReadout data={data} />}
      {confirm && (
        <Modal
          title={
            confirm === "stop"
              ? "Arrêter Paco Vocal ?"
              : "Lever l’arrêt de Paco Vocal ?"
          }
          close={() => ask(undefined)}
        >
          <p>
            {confirm === "stop"
              ? "Les nouveaux appels seront refusés et les appels en cours seront interrompus dès que possible. Vérifie aussi leur clôture chez le prestataire."
              : "Vérifie les tarifs et les provisions. La reprise reste soumise au mode configuré et aux plafonds actuels. Aucun appel ne redémarrera automatiquement."}
          </p>
          <div className="row">
            <button onClick={() => ask(undefined)}>Annuler</button>
            <button
              className={confirm === "stop" ? "danger" : "solid"}
              onClick={() => send(confirm)}
            >
              {confirm === "stop"
                ? "Confirmer l’arrêt"
                : "Confirmer la reprise"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
