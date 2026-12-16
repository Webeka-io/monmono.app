import AuthScreen, { type Search } from "../auth/AuthScreen";

export default async function Signup({
  searchParams,
}: {
  searchParams: Search;
}) {
  return <AuthScreen mode="signup" query={await searchParams} />;
}
