import { redirect } from "next/navigation";
import { z } from "zod";
import { today } from "@/lib/model";
import { journalPath } from "@/lib/journal/paths";

export default async function LegacyLink({
  searchParams,
}: PageProps<"/app/progression/route">) {
  const { date } = await searchParams;
  const day = z.iso
    .date()
    .refine((value) => value >= "0001-01-01" && value <= today())
    .safeParse(date).data;
  redirect(journalPath(day));
}
