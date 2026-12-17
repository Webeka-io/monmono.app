import { quotaRules, quotaVersion } from "../lib/billing/quotas";
import { offer } from "../lib/billing/offer";
import { allowance } from "../lib/vocal/policy";

console.log(
  JSON.stringify(
    {
      version: quotaVersion,
      free: { ...quotaRules("free"), voiceLifetimeSeconds: offer.free },
      premium: { ...quotaRules("premium"), voiceMonthlySeconds: offer.premium },
      pilot: {
        ...quotaRules("pilot"),
        voiceMonthlySeconds: allowance("pilot"),
      },
      // These adjustable limits live in Postgres. This diagnostic stays offline.
      replyLimitsSource: "public.paco_reply_limits()",
      obsoleteVariablesIgnored: [
        "PACO_FREE_CHAT_LIMIT",
        "PACO_CHAT_LIMIT",
        "PACO_TRANSCRIBE_LIMIT",
        "PACO_ANALYSIS_LIMIT",
      ].filter((name) => process.env[name] !== undefined),
    },
    null,
    2,
  ),
);
