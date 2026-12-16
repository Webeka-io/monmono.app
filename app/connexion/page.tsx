import AuthScreen, { type Search } from "../auth/AuthScreen";

export default async function Login({
  searchParams,
}: {
  searchParams: Search;
}) {
  return <AuthScreen mode="login" query={await searchParams} />;
}
