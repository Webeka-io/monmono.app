import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Target } from "lucide-react";
import { z } from "zod";
import { journalPath } from "@/lib/journal/paths";
import { progressSummary } from "@/lib/v2/coaching-server";
import Goals from "./Goals";
import History from "./History";
import Journal from "./Journal";
import ui from "./journal.module.css";

export default async function Progression({
  searchParams,
}: PageProps<"/app/progression">) {
  const { vue, date, tab, section } = await searchParams;
  const day = z.iso.date().safeParse(date).data;
  if (vue === "conduite" || vue === "defis") redirect(journalPath(day));
  // Older links identify the journal entry by its date alone.
  const journal = tab === "progression" || !!day;
  return (
    <div className={ui.journal}>
      <nav className={ui.tabs} aria-label="Suivi de mes leçons">
        <Link
          href="/app/progression?tab=objectifs"
          aria-current={journal ? undefined : "page"}
        >
          <Target size={18} aria-hidden /> Objectifs
        </Link>
        <Link href={journalPath()} aria-current={journal ? "page" : undefined}>
          <BookOpen size={18} aria-hidden /> Progression
        </Link>
      </nav>
      {journal ? (
        <>
          <Journal requested={day} />
          <History
            initial={await progressSummary()}
            expanded={section === "suivi"}
          />
        </>
      ) : (
        <Goals />
      )}
    </div>
  );
}
