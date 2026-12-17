import Link from "next/link";
import { suiviPath } from "@/lib/journal/paths";
import { notFound } from "next/navigation";
import { frenchDate } from "@/lib/model";
import { edition, examen } from "@/lib/v2/catalogue";
import { objectiveProgress, practiceLabels } from "@/lib/v2/coaching";
import { objectives } from "@/lib/v2/objectives";
import { activities } from "@/lib/v2/programme";
import { questionForStudent } from "@/lib/v2/programme-cases";
import { Access, Header, base, training } from "../Training";
import { Case } from "./Case";

export default async function Objective({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ exercice?: string }>;
}) {
  const { id } = await params;
  const { exercice } = await searchParams;
  const target = objectives.find((o) => o.id === id);
  if (!target) notFound();
  const student = await training();
  const title = (
    <Header
      title={target.theme}
      back={{
        href: base + "/programme#" + target.block,
        label: "Mon programme",
      }}
    />
  );
  if (!student.allowed || !student.practice)
    return (
      <>
        {title}
        <Access allowed={student.allowed} />
      </>
    );
  const {
    data,
    practice: { attempts, reminders, days },
  } = student;
  const { gearbox } = data.profile;
  const cases = activities(gearbox).filter((c) => c.id === id);
  const selected =
    exercice === undefined
      ? cases[0]
      : cases.find((c) => c.exerciceId === exercice);
  const other = cases.find((c) => c !== selected);
  const events = attempts.filter(
    (a) => a.kind === "programme" && a.objectiveId === id,
  );
  const ongoing = reminders.filter(
    (r) => days.length && cases.some((c) => c.exerciceId === r.itemId),
  );
  const progress = objectiveProgress(data, id, attempts, ongoing);
  const cards = examen().manoeuvres.filter((m) => m.objectifId === id);
  const href = base + "/programme/" + id + "?exercice=";
  return (
    <div className="narrow stack">
      {title}
      {selected ? (
        <section className="panel stack">
          <div className="row spread">
            <span className="eyebrow">
              {id} · Cas {cases.indexOf(selected) + 1} sur {cases.length}
            </span>
            {other && (
              <Link className="link" href={href + other.exerciceId}>
                Autre situation
              </Link>
            )}
          </div>
          <div>
            <h2>{selected.titre}</h2>
            <p className="muted">{selected.objectif}</p>
          </div>
          <p>{selected.situation}</p>
          <Case
            key={selected.exerciceId + gearbox + edition}
            item={questionForStudent(selected)}
            version={edition}
            gearbox={gearbox}
            other={other ? href + other.exerciceId : null}
          />
        </section>
      ) : (
        <div className="panel stack">
          <p>
            Cette situation est indisponible. Tu peux toujours préparer cet
            objectif avec ton moniteur.
          </p>
          {other && (
            <Link className="secondary" href={href + other.exerciceId}>
              Choisir une situation disponible
            </Link>
          )}
        </div>
      )}
      <section className="panel stack">
        <h2>Mon suivi · {id}</h2>
        <div>
          <h3>Ma conduite</h3>
          <p>
            {practiceLabels[progress.practice]}
            {progress.practiceDate && " · " + frenchDate(progress.practiceDate)}
          </p>
        </div>
        <div>
          <h3>Mes révisions</h3>
          {progress.first ? (
            <p>
              Premiers essais réussis sans aide · {progress.firstCorrect} sur{" "}
              {progress.first}
              <br />
              Erreurs ouvertes · {progress.errors}
              <br />
              Rappels · {days.length ? progress.reminders : "désactivés"}
              {progress.nextReminder &&
                " · Prochain le " + frenchDate(progress.nextReminder)}
              {progress.lastCorrection && (
                <>
                  <br />
                  Dernière erreur corrigée le{" "}
                  {frenchDate(progress.lastCorrection)}
                </>
              )}
            </p>
          ) : (
            <p>Aucun essai enregistré.</p>
          )}
          {events.length > 0 && (
            <details>
              <summary>Historique des essais</summary>
              <ul>
                {events.map((a) => (
                  <li key={a.id}>
                    {frenchDate(a.createdAt)} ·{" "}
                    {cases.find((c) => c.exerciceId === a.itemId)?.titre ??
                      a.itemId}{" "}
                    · {a.correct ? "Réussi" : "À revoir"}{" "}
                    <small>v{a.version}</small>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <div>
          <h3>Mon ressenti</h3>
          <p>
            Confiance ·{" "}
            {progress.confidence
              ? progress.confidence + "/5"
              : "non renseignée"}
            <br />
            Stress ·{" "}
            {progress.stress ? progress.stress + "/5" : "non renseigné"}
          </p>
          {progress.comment && <p>« {progress.comment} »</p>}
        </div>
        <Link href={"/app/debrief?objectif=" + id} className="secondary">
          Noter ma conduite et mon ressenti
        </Link>
        <Link href={suiviPath} className="link">
          Revoir mes leçons
        </Link>
      </section>
      {!!cards.length && (
        <section className="panel stack">
          <h2>À travailler en leçon</h2>
          {cards.map((card) => (
            <Link
              className="choice"
              key={card.id}
              href={base + "/manoeuvres?fiche=" + card.id}
            >
              {card.titre}
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
