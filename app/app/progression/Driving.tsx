import { useState } from "react";
import {
  Award,
  ChevronDown,
  Clock3,
  Heart,
  MessageSquareQuote,
  Route,
} from "lucide-react";
import { Lessons, noteOrigins } from "@/components/Memory";
import { useStudent } from "@/components/Student";
import { frenchDate, today } from "@/lib/model";
import {
  drivingObservations,
  duration,
  lessonActivity,
  type Observation,
} from "@/lib/progression";
import styles from "./progression.module.css";

const categories = {
  success: { title: "Mes réussites", Icon: Award },
  difficulty: { title: "Mes difficultés", Icon: Route },
  feeling: { title: "Mon ressenti", Icon: Heart },
  feedback: { title: "Retours du moniteur", Icon: MessageSquareQuote },
};
const origins = {
  ...noteOrigins,
  lesson: "Mon débrief",
  followUp: "Retour sur objectif",
};

function Observations({
  kind,
  rows,
}: {
  kind: keyof typeof categories;
  rows: Observation[];
}) {
  const [limit, setLimit] = useState(1);
  if (!rows.length) return null;
  const { title, Icon } = categories[kind];
  const canExpand =
    rows.length > 1 || rows[0].text.length > 145 || rows[0].text.includes("\n");
  const expanded = limit > 1;
  return (
    <section className={styles.category} data-kind={kind}>
      <span className={styles.symbol}>
        <Icon size={22} aria-hidden />
      </span>
      <div>
        <h3>
          {canExpand ? (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setLimit(expanded ? 1 : 5)}
            >
              {title}
              {rows.length > 1 && (
                <span className={styles.count}>{rows.length}</span>
              )}
              <ChevronDown size={19} aria-hidden />
            </button>
          ) : (
            title
          )}
        </h3>
        {rows
          .slice(0, limit)
          .map(({ id, text, date, label, origin }, index) => (
            <article key={`${origin}-${id}-${index}`}>
              {label && <strong>{label}</strong>}
              <p className={canExpand && !expanded ? styles.clamp : undefined}>
                {text}
              </p>
              <small>
                {kind === "feedback" && "Rapporté par toi · "}
                {origins[origin]} · {frenchDate(date)}
              </small>
            </article>
          ))}
        {expanded && rows.length > limit && (
          <button
            type="button"
            className={styles.inline}
            onClick={() => setLimit(limit + 5)}
          >
            Voir la suite
          </button>
        )}
      </div>
    </section>
  );
}

export function DrivingSummary() {
  const { data } = useStudent();
  const observations = drivingObservations(data, today());
  const empty = !Object.values(observations).some((rows) => rows.length);
  return (
    <section className={`panel ${styles.summary}`}>
      <h2>Mon bilan</h2>
      {empty ? (
        <div className={styles.empty}>
          <Award size={34} aria-hidden />
          <h3>
            {data.lessons.length
              ? "Qu’est-ce qui a bien marché ?"
              : "Après ta première leçon"}
          </h3>
          <p>
            Dans ton débrief, note ce que tu as réussi et ce que tu aimerais
            retravailler. Tu pourras ensuite relire tes progrès ici.
          </p>
        </div>
      ) : (
        (Object.keys(categories) as (keyof typeof categories)[]).map((kind) => (
          <Observations key={kind} kind={kind} rows={observations[kind]} />
        ))
      )}
    </section>
  );
}

const monthName = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});
const shortName = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  timeZone: "Europe/Paris",
});

function monthLabel(month: string) {
  return monthName.format(new Date(month + "-01T12:00Z"));
}
function MonthChart({
  months,
  selection,
  select,
}: {
  months: ReturnType<typeof lessonActivity>["months"];
  selection?: string;
  select: (month?: string) => void;
}) {
  const maximum = Math.max(...months.map((m) => m.minutes));
  const selected = months.find((m) => m.month === selection);
  function description(bucket: (typeof months)[number]) {
    const { month, count, timed, minutes } = bucket;
    const label = monthLabel(month);
    if (!count) return label + " · Aucune leçon";
    const time = timed ? duration(minutes) : "Durée inconnue";
    return `${label} · ${count} leçon${count > 1 ? "s" : ""} · ${time}`;
  }
  return (
    <div className={styles.chart}>
      <div role="group" aria-label="Durées ajoutées par mois">
        {months.map((bucket) => (
          <button
            key={bucket.month}
            type="button"
            aria-label={description(bucket)}
            aria-pressed={selected === bucket}
            onClick={() =>
              select(selected === bucket ? undefined : bucket.month)
            }
          >
            <span className={styles.track}>
              {bucket.minutes > 0 && (
                <span
                  style={{ height: `${(100 * bucket.minutes) / maximum}%` }}
                />
              )}
            </span>
            {shortName.format(new Date(bucket.month + "-01T12:00Z"))}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {selected
          ? description(selected)
          : "Choisis un mois pour voir ses leçons."}
      </p>
    </div>
  );
}

export function DrivingTime() {
  const { data } = useStudent();
  const {
    lessons,
    profile: { initialMinutes },
  } = data;
  const { minutes, timed, months } = lessonActivity(lessons, today());
  const hasTime = initialMinutes !== null || timed > 0;
  const [month, setMonth] = useState<string>();
  const showMonths = months.filter((bucket) => bucket.timed > 0).length > 1;
  const filter =
    showMonths && month
      ? { month, label: monthLabel(month), reset: () => setMonth(undefined) }
      : undefined;
  return (
    <>
      {(lessons.length > 0 || !!initialMinutes) && (
        <section className={`panel ${styles.time}`}>
          <h2>
            Temps de conduite <Clock3 size={22} aria-hidden />
          </h2>
          <div className={styles.total}>
            {hasTime && (
              <strong>{duration((initialMinutes ?? 0) + minutes)}</strong>
            )}
            {lessons.length > 0 && (
              <span>
                {lessons.length} leçon{lessons.length > 1 ? "s" : ""}{" "}
                {lessons.length > 1 ? "confirmées" : "confirmée"}
              </span>
            )}
          </div>
          {showMonths && (
            <MonthChart months={months} selection={month} select={setMonth} />
          )}
          <div className={styles.breakdown}>
            <p>
              Déclaré à l’arrivée ·{" "}
              {initialMinutes === null
                ? "Non renseigné"
                : duration(initialMinutes)}
            </p>
            <p>
              Durées ajoutées ·{" "}
              {timed ? `${minutes} min` : "Aucune durée renseignée"}
              {minutes >= 60 && ` (${duration(minutes)})`}
            </p>
          </div>
          {timed < lessons.length && (
            <small>Les séances sans durée sont exclues du calcul.</small>
          )}
        </section>
      )}
      <div className={styles.lessons}>
        <Lessons key={filter?.month} pageSize={4} filter={filter} />
      </div>
    </>
  );
}
