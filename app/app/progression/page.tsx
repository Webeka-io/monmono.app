import History from "./History";
import Journal from "./Journal";

export default async function Progression({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const { vue } = await searchParams;
  return vue === "defis" || vue === "conduite" ? <History /> : <Journal />;
}
