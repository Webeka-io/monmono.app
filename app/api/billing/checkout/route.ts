import { billingRedirect } from "@/lib/billing/handlers";

export async function POST(request: Request) {
  return billingRedirect(request, "checkout");
}
