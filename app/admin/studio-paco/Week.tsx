import { generationReady } from "@/lib/studio/generation-ready";
import { useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Film,
  LockKeyhole,
  PauseCircle,
  Play,
  Settings,
} from "lucide-react";
import {
  type Command,
  type Reply,
  type Snapshot,
  type Version,
} from "@/lib/studio/types";
import {
  approvalFor,
  blockers,
  episodeFor,
  Issues,
  labels,
  Modal,
  onDay,
  pageDays,
  rubrics,
  slotFor,
  slotState,
  slotVersion,
  useStudio,
  weeklyRender,
  when,
} from "./common";
import { Suspend } from "./Dashboard";
import { Editorial, ExportPlayer } from "./Editor";
import { Attest, Rework } from "./Review";

type Selection = Extract<Command, { action: "program" }>["items"];
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const emailStatus: Record<string, string> = {
  disabled: "E-mail désactivé",
  sent: "E-mail accepté par le prestataire",
  failed: "Échec de l’e-mail",
  unknown: "Envoi de l’e-mail à vérifier",
};
function firstDay(today: string, query: string | null) {
  if (
    query &&
    /^20\d\d-\d\d-\d\d$/.test(query) &&
    new Date(query).getUTCDay() === 1 &&
    shift(query, 0) === query
  )
    return query;
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  return shift(today, (weekday >= 4 ? 7 : 0) - weekday);
}
function enabled({ settings }: Snapshot) {
  return settings.enabled && !settings.paused && settings.live;
}

function episodeDay(s: Snapshot, day: string) {
  const p = s.proposals.find((p) => p.day === day);
  const booked = s.slots.find((x) => x.day === day);
  const manual = !!booked && (!p || p.state === "occupied");
  const v = manual
    ? slotVersion(s, booked)
    : s.versions.find((v) => v.id === p?.version_id);
  const slot = v && slotFor(s, v);
  const file =
    v && s.assets.find((a) => a.version_id === v.id && a.id === p?.asset_id);
  const ready =
    p?.state === "ready" && v && file && !slot && weeklyRender(s, p, v, file);
  const issues = ready ? blockers(s, v, file, day) : [];
  const review =
    ready &&
    !issues.length &&
    s.reviews.find(
      (r) =>
        r.attested &&
        r.version_id === v.id &&
        r.asset_id === file.id &&
        r.user_id === s.userId,
    );
  const item = review
    ? { versionId: review.version_id, reviewId: review.id, day }
    : null;
  let label = "Jour libre",
    tone = "",
    detail = "";
  if (slot) {
    const status = slotState(s, slot);
    label =
      status === "Prêt"
        ? enabled(s)
          ? "Prêt à partir"
          : "Planifié, diffusion suspendue"
        : status === "Suspendu"
          ? "Créneau suspendu"
          : status === "À vérifier"
            ? "Reçu à contrôler"
            : status;
    tone =
      status === "Prêt"
        ? enabled(s)
          ? "good"
          : "wait"
        : status === "Publié"
          ? "good"
          : ["Bloqué", "À vérifier", "Manqué"].includes(status)
            ? "bad"
            : "";
    if (manual) detail = "Créneau déjà réservé";
    if (slot.day !== day) detail = "Déplacé au " + onDay(slot.day);
  } else if (p) {
    label = {
      queued: p.instruction ? "Correction demandée" : "En attente",
      writing: "Rédaction",
      rendering: "Montage",
      blocked: "Bloqué",
      ready: "Export indisponible",
      scheduled: "Créneau absent",
      occupied: "Date occupée",
    }[p.state];
    tone = ["blocked", "ready", "scheduled"].includes(p.state) ? "bad" : "wait";
    detail = p.reason;
    if (file?.test_only) {
      label = "Démonstration";
      detail = "Non publiable";
    }
    if (ready) {
      label = issues.length ? "Bloqué" : review ? "Relu" : "À vérifier";
      tone = issues.length ? "bad" : review ? "good" : "info";
      detail =
        issues[0] ||
        (booked ? "Date occupée. Une autre date sera proposée." : "");
    }
  }
  return {
    day,
    p,
    v,
    manual,
    slot,
    file,
    ready,
    demo: !!file?.test_only && p?.state === "ready",
    issues,
    item,
    label,
    tone,
    detail,
  };
}
type Row = ReturnType<typeof episodeDay>;

function Departure() {
  const { s, go, admin } = useStudio();
  const next =
    enabled(s) && s.slots.find((slot) => slotState(s, slot) === "Prêt");
  return (
    <section className="card stack spread next-departure">
      <div className="row spread">
        <h2>Prochain départ</h2>
        <span className="symbol orange">
          <Clock3 />
        </span>
      </div>
      <div className="stack tight">
        <strong>
          {next ? onDay(next.day) + " à 18 h" : "Aucun départ autorisé"}
        </strong>
        <p className="muted">
          {next
            ? slotVersion(s, next).content.topic
            : enabled(s)
              ? "Aucun créneau valide à venir."
              : "Tu peux programmer les vidéos. La diffusion reste suspendue."}
        </p>
      </div>
      {admin && !s.settings.paused && s.settings.enabled ? (
        <Suspend />
      ) : (
        <button className="link" onClick={() => go("settings")}>
          Réglages de diffusion <ArrowRight />
        </button>
      )}
    </section>
  );
}

function ConfirmProgram({
  items,
  close,
}: {
  items: Selection;
  close: (done: boolean) => void;
}) {
  const { s, run, busy, errorText } = useStudio();
  const [results, setResults] = useState<Reply["results"]>();
  async function program(selection: Selection) {
    const reply = await run({ action: "program", items: selection });
    if (reply?.results)
      setResults((existing) => [
        ...(existing ?? []).filter(
          (r) => !selection.some((item) => r.versionId === item.versionId),
        ),
        ...reply.results!,
      ]);
  }
  return (
    <Modal
      title={results ? "Résultats par épisode" : "Valider et programmer"}
      close={() => {
        if (!busy) close(!!results);
      }}
    >
      <p>Un épisode par jour à 18 h, heure de Paris.</p>
      <ul className="destinations">
        <li>Instagram Reels · {labels.instagram}</li>
        <li>Facebook Reels · {labels.facebook}</li>
        <li>YouTube Shorts · {labels.youtube}</li>
      </ul>
      {!enabled(s) && (
        <p className="warn">
          <PauseCircle size={16} /> Diffusion suspendue. La réservation ne
          déclenche aucun envoi.
        </p>
      )}
      {items.map((item) => {
        const v = s.versions.find((v) => v.id === item.versionId)!;
        const result = results?.find((r) => r.versionId === v.id);
        return (
          <div key={item.versionId} className="stack tight rule">
            <strong>{onDay(result?.day ?? item.day)} à 18 h</strong>
            <p>
              {v.content.topic} · V{v.revision}
            </p>
            {result &&
              (result.ok ? (
                <span className={"badge " + (enabled(s) ? "good" : "wait")}>
                  <CheckCircle2 />
                  {enabled(s)
                    ? "Prêt à partir"
                    : "Planifié, diffusion suspendue"}
                </span>
              ) : (
                <>
                  <p className="error">{result.error}</p>
                  {result.suggestion && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        program([{ ...item, day: result.suggestion! }])
                      }
                    >
                      Valider pour le {onDay(result.suggestion)} à 18 h
                    </button>
                  )}
                </>
              ))}
          </div>
        );
      })}
      {errorText && (
        <p role="alert" className="error">
          {errorText}
        </p>
      )}
      {results ? (
        <button className="solid" disabled={busy} onClick={() => close(true)}>
          Revenir à ma semaine
        </button>
      ) : (
        <button
          className="primary"
          disabled={busy}
          onClick={() => program(items)}
        >
          <CalendarCheck2 />
          Confirmer la programmation
        </button>
      )}
    </Modal>
  );
}

function Episode({
  row,
  program,
  next,
  back,
}: {
  row: Row;
  program: (items: Selection) => void;
  next?: () => void;
  back: () => void;
}) {
  const { s, busy, admin, run, go, errorText } = useStudio();
  const [watched, watch] = useState(false);
  const { v, file, p, slot, item, issues, day } = row;
  if (!v || !file || !p) return null;
  const ids = { versionId: v.id, assetId: file.id };
  const approval = approvalFor(s, v);
  return (
    <>
      <div className="row spread">
        <button disabled={busy} onClick={back}>
          <ArrowLeft />
          Les sept jours
        </button>
        <strong>{onDay(slot?.day ?? day)} à 18 h · Paris</strong>
      </div>
      <div className="editor preview">
        <ExportPlayer v={v} file={file} onWatch={watch} />
        <div className="stack">
          <section className="stack card">
            <div className="row spread">
              <h2>
                {rubrics[p.rubric]} · V{v.revision}
              </h2>
              <span className={"badge " + row.tone}>{row.label}</span>
            </div>
            {p.model && <small>Modèle utilisé · {p.model}</small>}
            {row.demo && (
              <p className="warn">
                Démonstration privée. Cette version ne peut être ni approuvée ni
                programmée.
              </p>
            )}
            {p.instruction && (
              <p className="notice">Consigne · {p.instruction}</p>
            )}
            <Editorial v={v} weekly />
          </section>
          <Issues items={issues} />
          {admin && row.ready && (
            <section className="stack card">
              {item ? (
                <>
                  <h2>
                    <CheckCircle2 size={20} /> Relecture confirmée
                  </h2>
                  <p>
                    Tu peux valider cet épisode ou l’ajouter à ta sélection dans
                    la semaine.
                  </p>
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => program([item])}
                  >
                    <CalendarCheck2 />
                    Valider et programmer
                  </button>
                  {next && (
                    <button disabled={busy} onClick={next}>
                      Relire la vidéo suivante <ArrowRight />
                    </button>
                  )}
                </>
              ) : (
                <Attest
                  finished={watched}
                  busy={busy}
                  disabled={!!issues.length}
                  labels={[
                    "J’ai vérifié la scène, le son, les sous-titres et les trois légendes.",
                    "J’ai contrôlé les extraits, leur sens et leur validité à la date proposée.",
                    "Je confirme les droits des visuels, de la voix et de la musique.",
                    "Je confirme les déclarations YouTube sur le public enfant et le contenu synthétique.",
                  ]}
                  submit={() =>
                    void run(
                      {
                        action: "attest",
                        ...ids,
                        sources: true,
                        rights: true,
                        youtube: true,
                      },
                      "Relecture enregistrée pour cet export.",
                    )
                  }
                />
              )}
              <Rework
                busy={busy}
                error={errorText}
                decide={async (replace, instruction) => {
                  const reply = await run(
                    replace
                      ? { action: "replace", ...ids }
                      : { action: "correct", ...ids, instruction },
                    replace
                      ? "Refus conservé. Un autre sujet est demandé."
                      : "Correction demandée. La nouvelle version attendra ta validation.",
                  );
                  if (reply) back();
                  return !!reply;
                }}
              />
            </section>
          )}
          {slot && admin && (
            <div className="card stack">
              {slot.frozen_at ? (
                <strong>
                  <LockKeyhole size={18} /> Épisode engagé et figé
                </strong>
              ) : (
                approval && (
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm("Révoquer la validation et libérer la date ?")
                      )
                        void run(
                          { action: "revoke", approvalId: approval.id },
                          "Validation révoquée.",
                        );
                    }}
                  >
                    Révoquer la validation
                  </button>
                )
              )}
              <button onClick={() => go("delivery")}>
                Suivre la diffusion
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function Week({
  initialVersion,
  monday,
}: {
  initialVersion?: Version;
  monday: string | null;
}) {
  const { s, admin, go, busy } = useStudio();
  const initial = s.proposals.find((p) => p.version_id === initialVersion?.id);
  const [start, move] = useState(
    () => initial?.monday ?? firstDay(s.today, monday),
  );
  const [selection, choose] = useState<string[]>([]);
  const [selected, open] = useState(initialVersion?.id);
  const [confirmItems, program] = useState<Selection>();
  const days = pageDays(start, 7);
  const rows = days.map((day) => episodeDay(s, day));
  const active = rows.find(
    (row) =>
      row.v?.id === selected && row.file && (row.ready || row.slot || row.demo),
  );
  const remaining = rows.filter((r) => r.ready && !r.issues.length && !r.item);
  const reviewed = rows.flatMap((r) => (r.item ? [r.item] : []));
  const count = remaining.length;
  const scheduled = rows.filter((r) => r.slot).length;
  const blocked = rows.filter((r) => r.tone === "bad").length;
  const notification = s.reminders.find((r) => r.monday === start);
  const batch = reviewed.filter((i) => selection.includes(i.reviewId));
  const period = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  })
    .formatRange(new Date(start), new Date(days[6]))
    .replace(/\s+/g, " ");
  function view(row?: Row) {
    open(row?.v?.id);
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(".studio h1")
        ?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  }
  function shiftWeek(delta: number) {
    const next = shift(start, delta);
    move(next);
    choose([]);
    window.history.replaceState(null, "", "?semaine=" + next);
  }
  return (
    <>
      {active ? (
        <Episode
          key={active.file!.id}
          row={active}
          program={program}
          back={() => view()}
          next={remaining.length ? () => view(remaining[0]) : undefined}
        />
      ) : (
        <>
          <div className="week-controls row spread">
            <div className="row">
              <button
                disabled={busy}
                className="icon"
                aria-label="Semaine précédente"
                onClick={() => shiftWeek(-7)}
              >
                <ChevronLeft />
              </button>
              <strong aria-live="polite">{period}</strong>
              <button
                disabled={busy}
                className="icon"
                aria-label="Semaine suivante"
                onClick={() => shiftWeek(7)}
              >
                <ChevronRight />
              </button>
            </div>
            {notification && (
              <details>
                <summary>
                  <Bell size={16} /> Rappel du dimanche
                </summary>
                <p className="notice wrap">
                  {when(notification.created_at)} · {notification.message}
                  <br />
                  {emailStatus[notification.email_state] ??
                    "E-mail non vérifié"}
                </p>
              </details>
            )}
          </div>
          <div className="split weekly-overview">
            <section className="studio-hero">
              <div className="sun" />
              <Image
                src="/monmono/paco-complice.webp"
                width={1122}
                height={1402}
                alt=""
                unoptimized
                loading="eager"
              />
              <div className="stack">
                <strong className="airtime">
                  <Film size={16} /> Relecture privée
                </strong>
                <div>
                  <h2>
                    {count} vidéo{count > 1 ? "s" : ""} à vérifier
                  </h2>
                  <p>
                    {scheduled} sur 7 planifiés
                    {reviewed.length
                      ? " · " +
                        reviewed.length +
                        " relu" +
                        (reviewed.length > 1 ? "s" : "")
                      : ""}
                    {blocked
                      ? " · " + blocked + " bloqué" + (blocked > 1 ? "s" : "")
                      : ""}
                  </p>
                </div>
                {count ? (
                  <button
                    disabled={busy}
                    className="solid"
                    onClick={() => view(remaining[0])}
                  >
                    <Play />{" "}
                    {reviewed.length || scheduled ? "Continuer" : "Commencer"}{" "}
                    la relecture
                  </button>
                ) : reviewed.length ? (
                  <button
                    className="solid"
                    onClick={() => view(rows.find((r) => r.item))}
                  >
                    Revoir un épisode <ArrowRight />
                  </button>
                ) : (
                  <button className="solid" onClick={() => go("settings")}>
                    <Settings />
                    Voir les réglages
                  </button>
                )}
              </div>
            </section>
            <Departure />
          </div>
          <section className="card week-list">
            <div className="row spread">
              <div className="stack tight">
                <h2>Les sept jours</h2>
                <p className="muted">
                  18 h à Paris · Sans validation, le jour reste vide.
                </p>
              </div>
              {!!reviewed.length && admin && (
                <div className="row">
                  <button
                    className="link"
                    onClick={() =>
                      choose(
                        batch.length === reviewed.length
                          ? []
                          : reviewed.map((i) => i.reviewId),
                      )
                    }
                  >
                    {batch.length === reviewed.length
                      ? "Tout désélectionner"
                      : "Sélectionner les épisodes relus"}
                  </button>
                  <button
                    className="primary"
                    disabled={busy || !batch.length}
                    onClick={() => program(batch)}
                  >
                    Valider et programmer la sélection ({batch.length})
                  </button>
                </div>
              )}
            </div>
            {(!s.settings.preparation ||
              (admin &&
                !generationReady(s.settings.health, new Date(s.now)))) && (
              <p className="week-off">
                <PauseCircle size={16} />{" "}
                {s.settings.preparation
                  ? "Préparation programmée, en attente des contrôles du service vidéo."
                  : "Préparation automatique désactivée."}{" "}
                <button className="link" onClick={() => go("settings")}>
                  Réglages
                </button>
              </p>
            )}
            {rows.map((r) => {
              const { v, p, slot, file, item } = r;
              const rubric = v ? episodeFor(s, v).rubric : p?.rubric;
              const accessible = !!v && (r.ready || !!slot || r.demo);
              return (
                <article className="week-row" key={r.day}>
                  <time dateTime={r.day}>
                    <span>{onDay(r.day, true).split(".")[0]}</span>
                    <b>{r.day.slice(-2)}</b>
                  </time>
                  <div className="week-copy">
                    <strong>
                      {v?.content.topic ||
                        (rubric ? rubrics[rubric] : "Aucun épisode prévu")}
                    </strong>
                    {v && rubric && (
                      <small>
                        <i className={"dot " + rubric} />
                        {rubrics[rubric]} · V{v.revision}
                        {file
                          ? " · " +
                            (file.duration_ms / 1000).toLocaleString("fr-FR") +
                            " s"
                          : ""}
                      </small>
                    )}
                    {r.detail && (
                      <small className={r.tone === "bad" ? "row-error" : ""}>
                        {r.detail}
                      </small>
                    )}
                    {p &&
                      ["queued", "blocked", "writing", "rendering"].includes(
                        p.state,
                      ) &&
                      p.attempts > 0 && (
                        <small>
                          {p.attempts} essai{p.attempts > 1 ? "s" : ""}
                          {p.state === "queued" &&
                            p.next_try &&
                            " · Prochain essai le " + when(p.next_try)}
                        </small>
                      )}
                  </div>
                  <span className={"badge " + r.tone}>{r.label}</span>
                  <div className="row week-action">
                    {item && (
                      <label>
                        <input
                          type="checkbox"
                          aria-label={"Sélectionner " + v?.content.topic}
                          checked={selection.includes(item.reviewId)}
                          onChange={(e) =>
                            choose(
                              e.target.checked
                                ? [...selection, item.reviewId]
                                : selection.filter((i) => i !== item.reviewId),
                            )
                          }
                        />
                      </label>
                    )}
                    {accessible && (
                      <button
                        disabled={busy}
                        aria-label={
                          (item || slot ? "Revoir" : "Vérifier") +
                          " · " +
                          v.content.topic
                        }
                        onClick={() =>
                          file && !r.manual ? view(r) : go("review", v)
                        }
                      >
                        <Play />
                        {item || slot ? "Revoir" : "Vérifier"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}
      {confirmItems && (
        <ConfirmProgram
          items={confirmItems}
          close={(done) => {
            program(undefined);
            if (done) view();
          }}
        />
      )}
    </>
  );
}
