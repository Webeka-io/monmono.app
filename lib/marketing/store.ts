import { admin } from "@/lib/server";
import type { Json } from "@/lib/database.types";
export async function marketing<T>(
  action: string,
  input: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await admin()
    .rpc("marketing_action", { p_action: action, p_input: input as Json })
    .abortSignal(AbortSignal.timeout(action === "maintenance" ? 5000 : 1200));
  if (error) throw new Error("marketing_store");
  return data as T;
}
