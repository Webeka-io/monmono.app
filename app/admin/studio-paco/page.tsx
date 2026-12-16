import { redirect, notFound } from "next/navigation";
import { authorize } from "@/lib/studio/admin";
import { connectionIssue } from "@/lib/studio/connection-check";
import { StudioError } from "@/lib/studio/db";
import { snapshot } from "@/lib/studio/snapshot";
import Studio from "./Studio";

export const metadata = {
  title: "Studio Paco · Mon Mono",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function StudioPage() {
  const member = await authorize().catch((e) => {
    if (e instanceof StudioError && e.status === 401)
      redirect("/connexion?next=%2Fadmin%2Fstudio-paco");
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
  return <Studio initial={JSON.parse(JSON.stringify(initial))} />;
}
