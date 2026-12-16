/** Convert plain timed SRT/WebVTT cues only. Ignore all styling and never
 * interpret URLs or HTML imported by an editor as player configuration. */
export function captions(text: string, duration: number) {
  const raw = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!raw || (!raw.includes("-->") && !raw.startsWith("WEBVTT")))
    return { vtt: null, error: null };
  const error = {
    vtt: null,
    error:
      "Les repères SRT ou VTT doivent être ordonnés et compris dans la durée de la vidéo.",
  };
  const sections = raw
    .replace(/^WEBVTT\s+/, "")
    .trim()
    .split(/\n[ \t]*\n+/);
  const time = (stamp: string) => {
    const m = stamp.match(/^(?:(\d{2}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/);
    return m
      ? Number(m[1] || 0) * 3600000 +
          Number(m[2]) * 60000 +
          Number(m[3]) * 1000 +
          Number(m[4])
      : NaN;
  };
  const result = ["WEBVTT"];
  let previous = 0;
  for (const block of sections) {
    const lines = block.split("\n");
    if (/^\d+$/.test(lines[0])) lines.shift();
    const stamps = lines
      .shift()
      ?.trim()
      .split(/\s+-->\s+/);
    if (
      stamps?.length !== 2 ||
      !lines.join("").trim() ||
      lines.join("").includes("-->")
    )
      return error;
    const [start, end] = stamps.map(time);
    if (!(start >= previous && end > start && end <= duration + 34))
      return error;
    previous = end;
    const cue = lines
      .join("\n")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    result.push(stamps.join(" --> ").replaceAll(",", ".") + "\n" + cue);
  }
  return { vtt: result.join("\n\n") + "\n", error: null };
}
