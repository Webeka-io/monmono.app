import { redirect, notFound } from "next/navigation";
import { authorize } from "@/lib/studio/admin";
import { connectionIssue } from "@/lib/studio/connection-check";
import { StudioError } from "@/lib/studio/db";
import { snapshot } from "@/lib/studio/snapshot";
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
    <Studio initial={JSON.parse(JSON.stringify(initial))} previews={previews} />
  );
}
