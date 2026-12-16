import { z } from "zod";
import { production, live, StudioError } from "./db";

export const socialId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
export const handle = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, "").toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9_.]{1,24}$/));
const visibility = z.enum([
  "PUBLIC_TO_EVERYONE",
  "MUTUAL_FOLLOW_FRIENDS",
  "FOLLOWER_OF_CREATOR",
  "SELF_ONLY",
]);
export const selection = z.strictObject({
  caption: z.string().trim().min(1).max(2200),
  privacy: visibility,
  comments: z.boolean(),
  duet: z.boolean(),
  stitch: z.boolean(),
  commercial: z.boolean(),
  own: z.boolean(),
  partner: z.boolean(),
  ai: z.boolean(),
  music: z.literal(true),
  original: z.literal(true),
  preview: z.literal(true),
  consent: z.literal(true),
});
export type Selection = z.infer<typeof selection>;
const interaction = z.object({ enabled: z.boolean() });
const limits = z.object({
  creator: z.object({
    nickname: z.string().min(1).max(128),
    canPostMore: z.boolean(),
  }),
  privacyLevels: z.array(z.object({ value: visibility })).min(1),
  postingLimits: z.object({
    maxVideoDurationSec: z.number().positive(),
    interactionSettings: z.object({
      allow_comment: interaction,
      allow_duet: interaction,
      allow_stitch: interaction,
    }),
  }),
  commercialContentTypes: z.array(z.object({ value: z.string() })),
});
export type Capabilities = z.infer<typeof limits>;
const ref = z.union([
  socialId,
  z.object({ _id: socialId }).transform((v) => v._id),
]);
const accountSchema = z.object({
  account: z.object({
    _id: socialId,
    profileId: ref,
    platform: z.literal("tiktok"),
    username: handle,
    isActive: z.literal(true),
  }),
});
const health = z.object({
  status: z.enum(["healthy", "warning"]),
  tokenStatus: z.object({ valid: z.literal(true) }),
  permissions: z.object({ canPost: z.literal(true) }),
});
export type Account = {
  account_id: string;
  username: string;
  profile_id: string;
};
export function verifiedAccount(
  expected: Account,
  raw: unknown,
  rights: unknown,
  info: unknown,
) {
  const account = accountSchema.safeParse(raw);
  const capabilities = limits.safeParse(info);
  if (
    !account.success ||
    !health.safeParse(rights).success ||
    !capabilities.success ||
    account.data.account._id !== expected.account_id ||
    account.data.account.username !== expected.username ||
    account.data.account.profileId !== expected.profile_id
  )
    throw new StudioError(
      "Identité, profil ou permissions TikTok non confirmés. Reconnecte le compte Mon Mono.",
      409,
    );
  return capabilities.data;
}
export function checkSelection(
  settings: Selection,
  info: Capabilities,
  duration: number,
) {
  const s = selection.parse(settings);
  const flags = info.postingLimits.interactionSettings;
  const types = info.commercialContentTypes.map((c) => c.value);
  if (
    !info.creator.canPostMore ||
    duration > info.postingLimits.maxVideoDurationSec * 1000 ||
    !info.privacyLevels.some((p) => p.value === s.privacy) ||
    (s.comments && !flags.allow_comment.enabled) ||
    (s.duet && !flags.allow_duet.enabled) ||
    (s.stitch && !flags.allow_stitch.enabled) ||
    (s.partner &&
      !["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS"].includes(s.privacy)) ||
    s.commercial !== (s.own || s.partner) ||
    (s.own && !types.includes("brand_organic")) ||
    (s.partner && !types.includes("brand_content")) ||
    (!s.commercial && !types.includes("none"))
  )
    throw new StudioError(
      "Durée, visibilité ou options incompatibles avec les droits TikTok actuels.",
      409,
    );
}
export function postBody(account: Account, url: string, options: Selection) {
  const s = selection.parse(options);
  return {
    content: s.caption,
    mediaItems: [{ type: "video", url }],
    platforms: [{ platform: "tiktok", accountId: account.account_id }],
    tiktokSettings: {
      privacy_level: s.privacy,
      allow_comment: s.comments,
      allow_duet: s.duet,
      allow_stitch: s.stitch,
      video_made_with_ai: s.ai,
      commercialContentType: s.partner
        ? "brand_content"
        : s.own
          ? "brand_organic"
          : "none",
      isBrandOrganicPost: s.own,
      brandPartnerPromote: s.partner,
      content_preview_confirmed: s.preview,
      express_consent_given: s.consent,
    },
    publishNow: true,
  };
}
export function tiktokConfig() {
  const profile = socialId.safeParse(process.env.ZERNIO_PROFILE_ID);
  if (
    !production() ||
    process.env.NODE_ENV !== "production" ||
    process.env.NODE_TEST_CONTEXT ||
    !process.env.ZERNIO_API_KEY?.trim() ||
    !profile.success
  )
    return null;
  return {
    profile: profile.data,
    active: live() && process.env.PACO_TIKTOK_ENABLED === "true",
  };
}

class Refused extends Error {}
async function request(path: string, body?: object): Promise<unknown> {
  const config = tiktokConfig();
  if (!config || (body && !config.active))
    throw new StudioError("Zernio désactivé.", 503);
  const response = await fetch("https://zernio.com/api/v1" + path, {
    method: body ? "POST" : "GET",
    redirect: "error",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + process.env.ZERNIO_API_KEY,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(body ? 15000 : 4000),
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (body && response && [400, 401, 403, 422].includes(response.status))
    throw new Refused();
  if (!response?.ok)
    throw new StudioError(
      "Zernio indisponible. Vérifie le compte et ses droits.",
      503,
    );
  return response.json().catch(() => null);
}
export async function connectUrl(profile: string, callback: string) {
  const params = new URLSearchParams({
    profileId: profile,
    scopes: "posting",
    redirect_url: callback,
    welcome: "true",
  });
  const data = z
    .object({ authUrl: z.url() })
    .safeParse(await request("/connect/tiktok?" + params));
  if (!data.success)
    throw new StudioError("Lien OAuth Zernio indisponible.", 503);
  const url = new URL(data.data.authUrl);
  if (
    url.origin !== "https://zernio.com" ||
    url.pathname !== "/connect/welcome" ||
    url.username ||
    url.password
  )
    throw new StudioError("Destination OAuth refusée.", 403);
  return url.href;
}
export async function creator(account: Account) {
  if (tiktokConfig()?.profile !== account.profile_id)
    throw new StudioError("Profil Zernio différent.", 409);
  const root = "/accounts/" + socialId.parse(account.account_id);
  const [raw, rights, info] = await Promise.all([
    request(root),
    request(root + "/health"),
    request(root + "/tiktok/creator-info?mediaType=video"),
  ]);
  return verifiedAccount(account, raw, rights, info);
}
const post = z.object({
  post: z.object({
    _id: socialId,
    platforms: z
      .array(
        z.object({
          platform: z.literal("tiktok"),
          accountId: ref.optional(),
          status: z.string(),
          platformPostUrl: z.string().nullish(),
        }),
      )
      .length(1),
  }),
});
export type Remote = {
  state: "published" | "submitted" | "rejected" | "unknown";
  id: string | null;
  link: string | null;
};
export function remoteState(
  raw: unknown,
  account: Account,
  id?: string,
): Remote {
  const result = post.safeParse(raw);
  const uncertain: Remote = { state: "unknown", id: id ?? null, link: null };
  if (!result.success) return uncertain;
  const { post: data } = result.data;
  const leg = data.platforms[0];
  if (
    (id && data._id !== id) ||
    (leg.accountId && leg.accountId !== account.account_id)
  )
    return uncertain;
  uncertain.id = data._id;
  if (["failed", "rejected", "cancelled"].includes(leg.status))
    return { ...uncertain, state: "rejected" };
  if (
    !["pending", "scheduled", "processing", "published", "publishing"].includes(
      leg.status,
    )
  )
    return uncertain;
  // A separate provider read must confirm the remote video and handle.
  if (id && leg.status === "published" && leg.platformPostUrl) {
    const target = leg.platformPostUrl.match(
      /^https:\/\/www\.tiktok\.com\/@([A-Za-z0-9_.]+)\/video\/[0-9]+$/,
    );
    if (!target || target[1].toLowerCase() !== account.username)
      return uncertain;
    return { state: "published", id, link: leg.platformPostUrl };
  }
  return { ...uncertain, state: "submitted" };
}
export async function sendPost(
  account: Account,
  url: string,
  options: Selection,
) {
  try {
    return remoteState(
      await request("/posts", postBody(account, url, options)),
      account,
    );
  } catch (error) {
    if (error instanceof Refused)
      return { state: "rejected" as const, id: null, link: null };
    throw error;
  }
}
export async function lookupPost(account: Account, id: string) {
  return remoteState(
    await request("/posts/" + socialId.parse(id)),
    account,
    id,
  );
}
