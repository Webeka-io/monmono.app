import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { objectiveProgress, practiceLabels } from "@/lib/v2/coaching";
import { blocks, objectives } from "@/lib/v2/objectives";
import { Access, Header, base, training } from "./Training";
import styles from "./programme.module.css";

export default async function Programme() {
  const student = await training();
  const practice = student.allowed ? student.practice : null;
  return (
    <div className="stack">
      <Header title="Mon programme" />
      <p>
        Les quatre grilles du livret B, à explorer dans l’ordre qui t’aide. Les
        repères C1.1 à C4.7 sont propres à Mon Mono.
      </p>
      {!practice && <Access allowed={student.allowed} />}
      {blocks.map((block) => {
        const entries = objectives
          .filter((o) => o.block === block.id)
          .map((o) => ({
            ...o,
            progress:
              student.allowed && practice
                ? objectiveProgress(
                    student.data,
                    o.id,
                    practice.attempts,
                    practice.reminders,
                  )
                : null,
          }));
        const count = entries.filter((o) => o.progress?.addressed).length;
        return (
          <details className="panel" key={block.id} id={block.id}>
            <summary className={styles.block}>
              <span className="eyebrow">{block.id}</span>
              <strong className="title">{block.titre}</strong>
              <span className="muted">
                {practice ? (
                  <>
                    {count}{" "}
                    {count === 1 ? "objectif abordé" : "objectifs abordés"} sur{" "}
                    {entries.length}
                  </>
                ) : (
                  <>{entries.length} objectifs</>
                )}
              </span>
            </summary>
            <div className={styles.list}>
              {entries.map((o) => (
                <Link
                  className={styles.entry}
                  key={o.id}
                  href={base + "/programme/" + o.id}
                  prefetch={false}
                >
                  <span className="pill">{o.id}</span>
                  <span>
                    {o.theme}
                    {o.progress && (
                      <small>{practiceLabels[o.progress.practice]}</small>
                    )}
                  </span>
                  <ChevronRight size={20} aria-hidden />
                </Link>
              ))}
            </div>
          </details>
        );
      })}
      <p className="muted">
        Les objectifs abordés viennent de tes retours en leçon. Les révisions
        sur écran restent séparées de ta pratique. Ton moniteur pourra t’aider à
        faire le point.
      </p>
      <Link className="secondary" href="/app/progression?tab=progression">
        Mes bilans
      </Link>
    </div>
  );
}
