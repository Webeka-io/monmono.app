import { publicClip } from "@/lib/library/published";
export function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const clip = publicClip(p.get("id") || "", p.get("phase") || "");
  if (!clip) return new Response(null, { status: 404 });
  return new Response(clip.vtt, {
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "public,max-age=3600",
    },
  });
}
