import Videos from "./Videos";
export default async function VideoPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return <Videos key={id ?? "catalogue"} id={id} />;
}
