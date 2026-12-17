import { redirect } from "next/navigation";
import { z } from "zod";
import { journalPath } from "@/lib/journal/paths";
import { today } from "@/lib/model";
import { progressSummary } from "@/lib/v2/coaching-server";
import Journal from "./Journal";

export default async function Progression({
  searchParams,
}: PageProps<"/app/progression">) {
  const { vue, date, tab, section } = await searchParams;
  const day = z.iso
    .date()
    .refine((value) => value >= "0001-01-01" && value <= today())
    .safeParse(date).data;
  const active = z.enum(["objectifs", "progression"]).safeParse(tab).data;
  const history = section === "suivi";
  if (vue !== undefined) redirect(journalPath(day));
  if (
    (date !== undefined && !day) ||
    (tab !== undefined && !active) ||
    (day && active === "objectifs") ||
    (section !== undefined && (!history || active !== "progression"))
  ) {
    if (day || active === "progression" || history)
      redirect(journalPath(day, history));
    redirect(active ? "/app/progression?tab=" + active : "/app/progression");
  }
  return <Journal requested={day} history={progressSummary()} />;
}
