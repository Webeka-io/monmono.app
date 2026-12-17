import { Interactive } from "@/components/Interactive";
import { ActivityVideo, ActivityVideos } from "@/components/ActivityVideo";
import Link from "next/link";
import { frenchDate, today } from "@/lib/model";
import { examen } from "@/lib/v2/catalogue";
import { examReview, examWindow } from "@/lib/v2/programme-dates";
import { Access, Header, base, training } from "../programme/Training";
import { Sources } from "../programme/Sources";
import { Result } from "./Result";
import { ReservedOption } from "@/components/PremiumInvite";
import { CallButton } from "@/components/vocal/CallButton";

export default async function Exam() {
  const student = await training(true);
  if (!student.allowed || !student.practice)
    return (
      <>
        <Header title="Jour J" />
        <Access allowed={student.allowed} />
        {!student.allowed && <ReservedOption context="exam" />}
      </>
    );
  const { exam, stage } = student.data.profile;
  const window = examWindow(exam, today());
  const previous = examReview(student.practice.sessions, exam);
  const earlier = student.practice.sessions.flatMap((session) => {
    const date = session.state.exam;
    if (session.kind !== "examen" || typeof date !== "string" || date === exam)
      return [];
    const review = examReview([session], date);
    return review ? [review] : [];
  });
  const { reperes } = examen();
  return (
    <div className="narrow stack">
      <Header title="Jour J" />
      <CallButton target={{ mode: "exam" }} label="M’entraîner à l’oral" />
      <div className="row spread">
        <span className="eyebrow">
          {exam ? frenchDate(exam) : "Date à préciser"}
        </span>
        <Link href="/app/parametres#exam" className="link">
          {exam ? "Modifier la date" : "Ajouter ma date"}
        </Link>
      </div>
      {window.kind === "today" && (
        <section className="panel stack">
          <h2>C’est aujourd’hui</h2>
          <p>
            Utilise Mon Mono uniquement hors conduite. Range ton téléphone avant
            de t’installer et écoute les indications de l’expert.
          </p>
        </section>
      )}
      {window.kind === "prepare" && (
        <section className="panel stack">
          <span className="pill">
            {window.days === 1 ? "La veille" : "J−" + window.days} · 2 à 5
            minutes
          </span>
          <h2>{window.priority}</h2>
          <div className="quote">
            <b>Ta question en leçon</b>« {window.question} »
          </div>
          <Link className="primary" href={window.href}>
            {window.activity}
          </Link>
        </section>
      )}
      {(window.kind === "later" || window.kind === "none") && (
        <p>
          À partir de deux semaines avant l’épreuve, retrouve ici un exercice
          court à J−14, J−7, J−3 et la veille.
        </p>
      )}
      {(window.kind === "past" || window.kind === "today") && (
        <Result key={exam} date={exam} previous={previous} />
      )}
      {window.kind === "none" && (
        <details open={stage === "retry" || !!previous}>
          <summary>J’ai déjà passé l’épreuve</summary>
          <Result date="" previous={previous} />
        </details>
      )}
      {earlier.map((review) => (
        <details key={review.exam}>
          <summary>
            {review.exam
              ? "Mon examen du " + frenchDate(review.exam)
              : "Mon examen sans date"}
          </summary>
          <Result date={review.exam} previous={review} />
        </details>
      ))}
      {exam &&
        !earlier.length &&
        stage === "retry" &&
        (window.kind === "later" || window.kind === "prepare") && (
          <details>
            <summary>Préparer ma reprise après un échec</summary>
            <Result date="" previous={null} />
          </details>
        )}
      {reperes.length ? (
        <section className="panel stack">
          <h2>Comprendre l’épreuve</h2>
          {reperes.some((r) => r.id === "exam-bilan") && (
            <p>
              L’expert observe notamment ta maîtrise des commandes, ta prise
              d’information, ton allure et tes échanges avec les autres usagers.
              Il évalue aussi ton autonomie face aux situations rencontrées.
            </p>
          )}
          <ActivityVideos>
            <div>
              {reperes.map((r) => (
                <details id={r.id} key={r.id}>
                  <summary>{r.question}</summary>
                  <Interactive id={r.id} practice />
                  <details>
                    <summary>Comprendre</summary>
                    <p>{r.reponse}</p>
                  </details>
                  <Sources urls={r.sources} />
                  <ActivityVideo kind="repere" id={r.id} />
                </details>
              ))}
            </div>
          </ActivityVideos>
        </section>
      ) : (
        <p>Les repères de l’épreuve sont en cours de vérification.</p>
      )}
      <div className="fields">
        <Link className="secondary" href={base + "/manoeuvres"}>
          Manœuvres
        </Link>
        <Link className="secondary" href={base + "/oral"}>
          Questions de l’examen
        </Link>
      </div>
    </div>
  );
}
