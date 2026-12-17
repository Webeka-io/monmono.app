import { redirect } from "next/navigation";
import { z } from "zod";
import { journalPath } from "@/lib/journal/paths";

export default async function LegacyHistory({
  searchParams,
}: PageProps<"/app/suivi">) {
  const { date } = await searchParams;
  redirect(journalPath(z.iso.date().safeParse(date).data, true));
}
