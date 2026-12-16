import AuthScreen from "../AuthScreen";
import { mayRecover } from "../recovery";
import { identity } from "@/lib/server";

export default async function ResetPassword() {
  const me = await identity();
  return (
    <AuthScreen mode="reset" expired={!me || !(await mayRecover(me.userId))} />
  );
}
