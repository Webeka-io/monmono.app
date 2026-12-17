import { exercises } from "@/lib/catalog";
import { identity, readData } from "@/lib/server";
import { getPlan } from "@/lib/access";
import { available } from "@/lib/practice";
import { notFound, redirect } from "next/navigation";
import Practice from "./Practice";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id === "examen") redirect("/app/entrainement#examen");
  if (["erreurs", "manoeuvres", "oral", "programme"].includes(id))
    redirect("/app/entrainement");
  const me = await identity();
  if (!me) redirect("/connexion");
  const { data } = await readData(me.userId, me.db);
  const x = exercises.find((x) => x.id === id);
  if (!x || !available(x, await getPlan(me.userId), data.profile)) notFound();
  return <Practice exercise={x} />;
}
