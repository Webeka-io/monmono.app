import { redirect } from "next/navigation";
import { z } from "zod";
import { today } from "@/lib/model";
import Journal from "./Journal";

export default async function Progression({
  searchParams,
}: PageProps<"/app/progression">) {
  const { vue, date, tab } = await searchParams;
  const day = z.iso
    .date()
    .refine((value) => value >= "0001-01-01" && value <= today())
    .safeParse(date).data;
  const active = z.enum(["objectifs", "progression"]).safeParse(tab).data;
  if (vue !== undefined)
    redirect(
      day ? `/app/progression?date=${day}` : "/app/progression?tab=progression",
    );
  if (
    (date !== undefined && !day) ||
    (tab !== undefined && !active) ||
    (day && active === "objectifs")
  )
    redirect(
      day
        ? `/app/progression?date=${day}`
        : active
          ? `/app/progression?tab=${active}`
          : "/app/progression",
    );
  return <Journal requested={day} />;
}
