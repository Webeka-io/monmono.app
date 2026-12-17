import { redirect } from "next/navigation";
import { z } from "zod";
import { journalPath } from "@/lib/journal/paths";

export default async function LegacyLink({
  searchParams,
}: PageProps<"/app/progression/route">) {
  const { date } = await searchParams;
  redirect(journalPath(z.iso.date().safeParse(date).data));
}
