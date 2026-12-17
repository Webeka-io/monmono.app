import { admin } from "@/lib/server";
const rates = {
  checkout: 5,
  portal: 8,
  cancel: 8,
  reactivate: 5,
  status: 16,
  intent: 15,
} as const;
export async function limitBilling(userId: string, action: keyof typeof rates) {
  const { data, error } = await admin().rpc("billing_limit", {
    p_user: userId,
    p_action: action,
    p_max: rates[action],
  });
  return !error && data === true;
}
