import { makeResult } from "@/lib/studio/make-result";
export const runtime = "nodejs";
export function POST(request: Request) {
  return makeResult(request);
}
