import Videos from "./Videos";
export default async function VideoPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; video?: string }>;
}) {
  const { id, video } = await searchParams;
  return <Videos key={video ?? id ?? "catalogue"} id={id} version={video} />;
}
