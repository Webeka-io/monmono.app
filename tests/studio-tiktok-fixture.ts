import type {
  Account,
  Capabilities,
  Selection,
} from "../lib/studio/tiktok-zernio";
export const account: Account = {
  account_id: "test-paco",
  username: "testpaco",
  profile_id: "test-profile",
};
export const options: Selection = {
  caption: "Observe avant de tourner.",
  privacy: "PUBLIC_TO_EVERYONE",
  comments: false,
  duet: false,
  stitch: false,
  commercial: false,
  own: false,
  partner: false,
  ai: true,
  music: true,
  original: true,
  preview: true,
  consent: true,
};
export const info: Capabilities = {
  creator: { nickname: "Créateur de test", canPostMore: true },
  privacyLevels: [{ value: "PUBLIC_TO_EVERYONE" }, { value: "SELF_ONLY" }],
  postingLimits: {
    maxVideoDurationSec: 60,
    interactionSettings: {
      allow_comment: { enabled: true },
      allow_duet: { enabled: false },
      allow_stitch: { enabled: false },
    },
  },
  commercialContentTypes: [
    { value: "none" },
    { value: "brand_organic" },
    { value: "brand_content" },
  ],
};
