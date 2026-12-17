import Link from "next/link";
import { BookOpen, CarFront, Heart, Target } from "lucide-react";
import { useStudent } from "@/components/Student";
import { blocks, objectives } from "@/lib/v2/objectives";
import {
  personalProgress,
  practiceLabels,
  revisionProgress,
} from "@/lib/v2/coaching";
import { frenchDate } from "@/lib/model";
import type { progressSummary } from "@/lib/v2/coaching-server";

export type ProgressSummary = Awaited<ReturnType<typeof progressSummary>>;

function openLesson(id: string) {
  const details = document.getElementById("lesson-" + id);
  if (details instanceof HTMLDetailsElement) details.open = true;
}

export function Training({ initial }: { initial: ProgressSummary }) {
  const { data, userId, rights } = useStudent();
  const summary =
    rights.fullHistory && userId === initial?.userId ? initial : null;
  return (
    <section className="stack panel">
      <h2>
        <Target aria-hidden /> Mes {objectives.length} repères de formation
      </h2>
      {!rights.fullHistory ? (
        <>
          <p>
            Découvre les quatre blocs de ton programme. Le suivi par objectif
            est inclus avec Pilote et Premium.
          </p>
          <Link href="/app/entrainement/programme" className="link">
            Mon programme
          </Link>
        </>
      ) : (
        <>
          <p className="muted">
            Les objectifs abordés en leçon reposent sur tes retours. Les
            exercices sur écran restent séparés de ta conduite.
          </p>
          {!summary && (
            <p role="status">
              Les résultats de révision sont indisponibles. Tes leçons restent
              consultables.
            </p>
          )}
          {blocks.map((block) => {
            const rows = objectives
              .filter((o) => o.block === block.id)
              .map((o) => ({
                ...o,
                row: personalProgress(
                  data,
                  o.id,
                  summary?.revisions[o.id] ?? revisionProgress(o.id, [], []),
                ),
              }));
            const count = rows.filter((o) => o.row.addressed).length;
            return (
              <details key={block.id}>
                <summary>
                  {block.id} · {block.titre}
                  <br />
                  <small>
                    {count}{" "}
                    {count > 1 ? "objectifs abordés" : "objectif abordé"} sur{" "}
                    {rows.length}
                  </small>
                </summary>
                <div className="stack tw:pt-3">
                  {rows.map(({ id, theme, row }) => (
                    <article key={id} className="panel stack">
                      <h3>
                        {id} · {theme}
                      </h3>
                      <div>
                        <strong>
                          <CarFront size={17} /> Ma conduite
                        </strong>
                        <p>
                          {practiceLabels[row.practice]}{" "}
                          {row.practiceDate &&
                            "· " + frenchDate(row.practiceDate)}
                        </p>
                        {row.lastReturn && (
                          <small>
                            Manœuvre du {frenchDate(row.lastReturn.date)} ·{" "}
                            {row.lastReturn.help === "verbal"
                              ? "Aide verbale"
                              : row.lastReturn.help === "intervention"
                                ? "Intervention sur les commandes"
                                : row.lastReturn.help === "alone"
                                  ? "Essai seul"
                                  : "Non travaillée"}
                          </small>
                        )}
                      </div>
                      <div>
                        <strong>
                          <BookOpen size={17} /> Mes révisions
                        </strong>
                        {!summary ? (
                          <p>Données indisponibles</p>
                        ) : row.first ? (
                          <>
                            <p>
                              Premiers essais sans aide réussis ·{" "}
                              {row.firstCorrect} sur {row.first}. Nouveaux
                              essais · {row.retries}.{" "}
                              {row.assisted > 0 &&
                                "Avec aide · " + row.assisted + "."}
                            </p>
                            <p>
                              Erreurs ouvertes · {row.errors}. Rappels ·{" "}
                              {row.reminders}.
                            </p>
                            {row.nextReminder && (
                              <p>
                                Prochain rappel le{" "}
                                {frenchDate(row.nextReminder)}
                              </p>
                            )}
                            {row.lastCorrection && (
                              <small>
                                Dernière erreur corrigée sans aide le{" "}
                                {frenchDate(row.lastCorrection)}
                              </small>
                            )}
                          </>
                        ) : (
                          <p>Aucun essai sur les situations du programme.</p>
                        )}
                      </div>
                      <div>
                        <strong>
                          <Heart size={17} /> Mon ressenti
                        </strong>
                        {!row.confidence && !row.stress && !row.comment && (
                          <p>Non renseigné</p>
                        )}
                        {row.confidence && (
                          <p>Confiance · {row.confidence} sur 5</p>
                        )}
                        {row.stress && <p>Stress · {row.stress} sur 5</p>}
                        {row.comment && <p>{row.comment}</p>}
                      </div>
                      {!!row.lessons.length && (
                        <div className="row">
                          {row.lessons.map((id) => {
                            const lesson = data.lessons.find(
                              (l) => l.id === id,
                            );
                            return (
                              lesson && (
                                <a
                                  key={id}
                                  href={"#lesson-" + id}
                                  onClick={() => openLesson(id)}
                                  className="link"
                                >
                                  Voir la séance du {frenchDate(lesson.date)}
                                </a>
                              )
                            );
                          })}
                        </div>
                      )}
                      <Link
                        className="link"
                        prefetch={false}
                        href={"/app/entrainement/programme/" + id}
                      >
                        Ouvrir l’objectif {id}
                      </Link>
                    </article>
                  ))}
                </div>
              </details>
            );
          })}
          <small>
            Les quatre blocs servent à organiser ta formation. Seul ton moniteur
            peut t’aider à confirmer ce que tu réalises au volant.
          </small>
        </>
      )}
    </section>
  );
}
