import { redirect } from "next/navigation";
import { z } from "zod";
import Journal from "./Journal";

export default async function Progression({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string | string[]; date?: string | string[] }>;
}) {
  const { vue, date } = await searchParams;
  const day = z.iso.date().safeParse(date).data;
  if (vue !== undefined)
    redirect(day ? `/app/progression?date=${day}` : "/app/progression");
  return <Journal requested={day} />;
}
