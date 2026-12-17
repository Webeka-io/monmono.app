import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { episodes, series, publicClip } from "@/lib/library/published";
import { Picker } from "./Picker";
import s from "./videos.module.css";
export const metadata = {
  title: "Les vidéos de Paco • Mon Mono",
  description:
    "Prépare le permis B en vidéo avec Paco. Choisis une série ou un thème et découvre la correction après chaque question.",
  robots: { index: true, follow: true },
};
const themes: Record<string, string> = {
  vehicule: "Vérifications du véhicule",
  secours: "Premiers secours",
  situation: "Situations de conduite",
  manoeuvre: "Manœuvres",
  repere: "Jour de l’examen",
};
const byId = new Map(episodes.map((e) => [e.id, e]));
const items = [
  ...series.map((a) => ({
    href: "?serie=" + a.numero,
    title: a.numero + " · " + byId.get(a.vehiculeId)!.title,
    group: "Séries de l’oral",
  })),
  ...episodes.map((e) => ({
    href: "?episode=" + e.id,
    title: e.title,
    group: themes[e.kind],
  })),
];
export default async function Videos({
  searchParams,
}: {
  searchParams: Promise<{
    episode?: string;
    serie?: string;
    etape?: string;
    phase?: string;
  }>;
}) {
  const p = await searchParams;
  const a = p.episode
    ? undefined
    : series.find((x) => x.numero === (p.serie ?? "02"));
  const e = byId.get(p.episode ?? "");
  if (!a && !e) notFound();
  const current = a ? "?serie=" + a.numero : "?episode=" + e!.id;
  const group = items.find((i) => i.href === current)!.group;
  const list = items.filter((i) => i.group === group);
  const next =
    list[(list.findIndex((i) => i.href === current) + 1) % list.length];
  const steps = (
    a ? [byId.get(a.vehiculeId)!, byId.get(a.secoursId)!] : [e!]
  ).flatMap((x) => x.steps.map((step) => ({ ...step, title: x.title })));
  const n = Number(p.etape ?? 1);
  const step = steps[n - 1];
  if (!step) notFound();
  const corrected = p.phase === "correction";
  const phase = corrected ? "correction" : "question";
  const clip = publicClip(step.id, phase)!;
  const href = (index: number) => "/videos-paco" + current + "&etape=" + index;
  return (
    <main className={s.page}>
      <header>
        <Link href="/">
          <Image
            src="/monmono/logo.png"
            width={138}
            height={48}
            style={{ objectFit: "contain" }}
            alt="Mon Mono • Accueil"
          />
        </Link>
        <Link href="/app/entrainement">Mon entraînement →</Link>
      </header>
      <h1>Les vidéos de Paco</h1>
      <div className={s.grid}>
        <section>
          <div className={s.caption}>
            {a ? "Série " + a.numero : group} ·{" "}
            {corrected ? "Correction" : "Question"} {n}/{steps.length}
          </div>
          <h2>{step.title}</h2>
          <video
            key={clip.hash}
            controls
            playsInline
            crossOrigin="anonymous"
            preload="metadata"
            src={clip.src}
            aria-label={step.title + " · " + phase}
          >
            <track
              src={`/videos-paco/sous-titres?id=${step.id}&phase=${phase}&v=${clip.hash}`}
              kind="captions"
              srcLang="fr"
              label="Français"
            />
          </video>
          <p>{clip.text}</p>
          <div className={s.actions}>
            <Link
              prefetch={false}
              href={href(n) + (corrected ? "" : "&phase=correction")}
            >
              {corrected ? "Revoir la question" : "Voir la correction"}
            </Link>
            {corrected && (
              <Link
                prefetch={false}
                href={
                  n < steps.length ? href(n + 1) : "/videos-paco" + next.href
                }
              >
                {n < steps.length
                  ? "Question suivante"
                  : a
                    ? "Série suivante"
                    : "Vidéo suivante"}{" "}
                →
              </Link>
            )}
          </div>
          {steps.length > 1 && (
            <nav aria-label="Étapes">
              {steps.map((x, i) => (
                <Link
                  key={x.id}
                  aria-current={n === i + 1 ? "step" : undefined}
                  prefetch={false}
                  href={href(i + 1)}
                >
                  {["Vérification", "Sécurité", "Secours"][i]}
                </Link>
              ))}
            </nav>
          )}
        </section>
        <Picker key={current} items={items} group={group} current={current} />
      </div>
    </main>
  );
}
