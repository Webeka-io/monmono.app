export const pixelId = "1890399708873126";
export const revision = 2;
export type Decision = "accepted" | "refused";
export type Proof = {
  choice: Decision | "unknown";
  at: number;
  version: number;
};
export function expires(at: number) {
  const date = new Date(at);
  // Last day of the sixth calendar month for dates such as 31 August.
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 6);
  const month = date.getUTCMonth();
  date.setUTCDate(day);
  if (date.getUTCMonth() !== month) date.setUTCDate(0);
  return date.getTime();
}
export function decision(input: unknown, now = Date.now()): Proof | null {
  if (!input || typeof input !== "object") return null;
  const { choice, at, version } = input as Proof;
  if (
    (choice !== "accepted" && choice !== "refused") ||
    !(version === revision || (version === 1 && choice === "refused")) ||
    !Number.isSafeInteger(at) ||
    at > now ||
    !(expires(at) > now)
  )
    return null;
  return { choice, at, version };
}
export function publicPath(raw: string) {
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (
    !url ||
    url.username ||
    url.password ||
    url.origin !== "https://www.monmono.app" ||
    !["/", "/premium"].includes(url.pathname) ||
    url.search ||
    url.hash
  )
    return null;
  return url.pathname;
}
export function safeSource(raw: string) {
  if (!raw || publicPath(raw)) return true;
  if (!URL.canParse(raw)) return false;
  const ref = new URL(raw);
  return ref.protocol === "https:" && ref.href === ref.origin + "/";
}
export function realClick(url: URL) {
  const fbclid = url.searchParams.get("fbclid");
  return (url.pathname === "/" || url.pathname === "/premium") &&
    !url.hash &&
    url.searchParams.size === 1 &&
    fbclid &&
    /^[a-zA-Z0-9._-]{10,500}$/.test(fbclid)
    ? fbclid
    : null;
}
