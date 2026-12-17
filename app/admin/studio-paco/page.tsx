import layout from "./interactive.module.css";
import { redirect, notFound } from "next/navigation";
import { authorize } from "@/lib/studio/admin";
import { connectionIssue } from "@/lib/studio/connection-check";
import { StudioError } from "@/lib/studio/db";
import { snapshot } from "@/lib/studio/snapshot";
import { drafts } from "@/lib/library/interactive";
import { recapIndex } from "@/lib/library/recap-preview";
import Studio from "./Studio";

export const metadata = {
  title: "Studio Paco · Mon Mono",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function StudioPage({
  searchParams,
}: PageProps<"/admin/studio-paco">) {
  const { semaine, videotheque, vocal, make } = await searchParams;
  const destination =
    make === "connexion"
      ? "?make=connexion"
      : vocal === "budget"
        ? "?vocal=budget"
        : videotheque === "eleves"
          ? "?videotheque=eleves"
          : typeof semaine === "string" && /^\d{4}-\d{2}-\d{2}$/.test(semaine)
            ? "?semaine=" + semaine
            : "";
  const member = await authorize().catch((e) => {
    if (e instanceof StudioError && e.status === 401)
      redirect(
        "/connexion?next=" +
          encodeURIComponent("/admin/studio-paco" + destination),
      );
    if (e instanceof StudioError && e.status === 403) notFound();
    console.error("STUDIO_ACCESS", connectionIssue(e));
    return null;
  });
  if (!member)
    return (
      <main>
        <h1>Studio indisponible</h1>
        <p>Vérifiez la connexion privée et les migrations du Studio.</p>
      </main>
    );
  const catalogue =
    member.role === "admin" ? await drafts().catch(() => null) : null;
  const filter = Number((await searchParams).lot) || 1;
  const initial = await snapshot(member);
  const previews =
    member.role === "admin"
      ? (await recapIndex().catch(() => [])).map(
          ({ file, title, theme, durationMs, captions }) => ({
            file,
            title,
            theme,
            durationMs,
            captions,
          }),
        )
      : [];
  return (
    <>
      {catalogue && (
        <details className={layout.drafts} open>
          <summary>Exercices interactifs · essais privés</summary>
          <nav aria-label="Lots privés">
            {Array.from({ length: 19 }, (_, i) => (
              <a
                key={i}
                aria-current={filter === i + 1 ? "page" : undefined}
                href={"?lot=" + (i + 1)}
              >
                Lot {i + 1}
              </a>
            ))}
          </nav>
          <p>
            Lot {filter} · Lecture réservée aux administrateurs avec accès aux
            exercices. Publication désactivée.
          </p>
          <ul>
            {catalogue.episodes
              .filter((e) => e.lot === filter)
              .map((e) => (
                <li key={e.id}>
                  <a href={e.url}>
                    <small>{e.id}</small>
                    {e.title}
                  </a>
                </li>
              ))}
          </ul>
        </details>
      )}
      <Studio
        initial={JSON.parse(JSON.stringify(initial))}
        previews={previews}
      />
    </>
  );
}
