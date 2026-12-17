import { exercises } from "@/lib/catalog";
import { renderProfile } from "@/lib/server";
import { requireStudent } from "@/lib/student-server";
import { getPlan } from "@/lib/access";
import { available } from "@/lib/practice";
import { notFound } from "next/navigation";
import Practice from "./Practice";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const me = await requireStudent();
  const { data } = await renderProfile(me.userId, me.db);
  const x = exercises.find((x) => x.id === id);
  if (!x || !available(x, await getPlan(me), data.profile)) notFound();
  return <Practice exercise={x} />;
}
