import { changeRenewal } from "@/lib/billing/cancel";

export function POST(req: Request) {
  return changeRenewal(req, "reactivate");
}
