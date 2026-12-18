// Server/Node only. Never import Next, browser credentials or a service key here.
import { createHash } from "node:crypto";
import { createGateway } from "@ai-sdk/gateway";
import { getVercelOidcTokenSync } from "@vercel/oidc";
import { billingScope, legacySchema } from "../billing/policy";
import voice from "../../config/paco-vocal-v1.json";
import { ProviderIssue, type IssueCode } from "./issues";

type Env = Record<string, string | undefined>;
type Context = "app" | "worker";
const project = "prj_9tuKqqlpeH1I0bbouWCSYdLs9cPo";
const team = "team_4Amaao8JxWAfbtYoAF3jVLog";
const base = "https://ai-gateway.vercel.sh";
const tasks = {
  chat: ["PACO_CHAT_MODEL", "openai/gpt-4.1-mini", "CHAT", "language"],
  analysis: [
    "PACO_ANALYSIS_MODEL",
    "openai/gpt-4.1-mini",
    "ANALYSIS",
    "language",
  ],
  transcription: [
    "PACO_TRANSCRIPTION_MODEL",
    "openai/gpt-transcribe",
    "TRANSCRIPTION",
    "transcription",
  ],
  speech: [
    "PACO_SPEECH_MODEL",
    "elevenlabs/eleven-flash-v2.5",
    "SPEECH",
    "speech",
  ],
  reply: ["PACO_REPLY_MODEL", "elevenlabs/eleven-v4", "REPLY_V4", "speech"],
  studio: ["PACO_STUDIO_MODEL", "openai/gpt-6.3-astra", "STUDIO", "language"],
  studioSearch: [
    "PACO_STUDIO_MODEL",
    "openai/gpt-6.3-astra",
    "STUDIO_SEARCH",
    "language",
  ],
  alignment: [
    "PACO_STUDIO_SPEECH_MODEL",
    "elevenlabs/eleven-multilingual-v2",
    "ALIGNMENT",
    "speech",
  ],
} as const;
export type GatewayTask = keyof typeof tasks;
export type ReadyRoute = {
  ok: true;
  model: string;
  scope: string;
  provider: string;
  identity: "key" | "oidc";
  serviceTier: "standard";
  replyByok?: true;
};
type Block = { ok: false; reason: string; code: IssueCode };
const block = (reason: string, code: IssueCode = "configuration"): Block => ({
  ok: false,
  reason,
  code,
});

function environment(env: Env, context: Context) {
  if (context === "app") return billingScope(env);
  // An external worker has no Vercel deployment identity, but must be
  // attached to the Mon Mono database for the declared environment.
  if (env.VERCEL || env.PACO_WORKER_ENV !== env.SUPABASE_ENV) return null;
  return billingScope({
    ...env,
    VERCEL_ENV: env.SUPABASE_ENV === "local" ? "development" : env.SUPABASE_ENV,
  });
}
export function gatewayScope(env: Env = process.env, context: Context = "app") {
  const mode = environment(env, context),
    id = env.PACO_GATEWAY_SCOPE;
  if (
    !mode ||
    env.PACO_GATEWAY_ENV !== mode ||
    !id ||
    !/^[a-z][a-z0-9-]{2,62}$/.test(id) ||
    !id.endsWith("-" + mode) ||
    (context === "worker") !== id.includes("-worker-")
  )
    return null;
  return id;
}

function credentials(
  env: Env,
  context: Context,
  token = getVercelOidcTokenSync,
):
  Block | { ok: true; identity: "key" | "oidc"; value: string; scope: string } {
  const scope = gatewayScope(env, context);
  if (!scope)
    return block(
      "PACO_GATEWAY_ENV / PACO_GATEWAY_SCOPE incompatibles avec la base ou le processus.",
      "identity",
    );
  const local = env.SUPABASE_ENV === "local";
  if (
    !local &&
    context === "app" &&
    (env.VERCEL !== "1" ||
      env.VERCEL_PROJECT_ID !== project ||
      (env.VERCEL_TEAM_ID ?? env.PACO_GATEWAY_TEAM_ID) !== team ||
      (env.SUPABASE_ENV === "production" &&
        env.APP_URL !== "https://www.monmono.app"))
  )
    return block(
      "Vérifier VERCEL_PROJECT_ID, équipe et environnement Mon Mono.",
      "identity",
    );
  if (!local && context === "worker" && env.PACO_GATEWAY_TEAM_ID !== team)
    return block(
      "PACO_GATEWAY_TEAM_ID du worker différent de l’équipe Mon Mono.",
      "identity",
    );
  if (env.PACO_GATEWAY_AUTH === "key") {
    const value = env.AI_GATEWAY_API_KEY;
    if (
      !value ||
      (local
        ? value !== "simulated-monmono-" + context
        : !/^[!-~]{24,512}$/.test(value)) ||
      createHash("sha256").update(value).digest("hex") !==
        env.PACO_GATEWAY_KEY_SHA256
    )
      return block(
        "Clé dédiée AI_GATEWAY_API_KEY absente ou empreinte PACO_GATEWAY_KEY_SHA256 incorrecte.",
        "identity",
      );
    return { ok: true, identity: "key", value, scope };
  }
  if (
    env.PACO_GATEWAY_AUTH !== "oidc" ||
    env.AI_GATEWAY_API_KEY ||
    env.PACO_GATEWAY_KEY_SHA256 ||
    local ||
    context === "worker"
  )
    return block(
      "Choisir une seule identité PACO_GATEWAY_AUTH. Clé distincte obligatoire pour le worker.",
      "identity",
    );
  // Context and expiry preflight only. Vercel authenticates the JWT signature.
  try {
    const value = token(),
      [header, payload, sig, extra] = value.split(".");
    const c = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const now = Date.now() / 1000;
    if (
      header &&
      sig &&
      extra === undefined &&
      /^https:\/\/oidc\.vercel\.com(?:\/[\w.-]+)?$/.test(c.iss) &&
      c.project_id === project &&
      c.owner_id === team &&
      c.environment === env.VERCEL_ENV &&
      (!env.VERCEL_DEPLOYMENT_ID ||
        env.VERCEL_DEPLOYMENT_ID === c.deployment_id) &&
      Number.isFinite(c.exp) &&
      c.exp > now &&
      (c.nbf === undefined || (Number.isFinite(c.nbf) && c.nbf <= now))
    )
      return { ok: true, identity: "oidc", value, scope };
  } catch {
    /* No key or alternative deployment fallback. */
  }
  return block(
    "Jeton OIDC absent, expiré ou hors du projet, de l’équipe ou de l’environnement.",
    "identity",
  );
}

export function gatewayRoute(
  task: GatewayTask,
  env: Env = process.env,
  context: Context = "app",
  token = getVercelOidcTokenSync,
): ReadyRoute | Block {
  if (env.PACO_AI_MODE === "off")
    return block("Génération arrêtée par PACO_AI_MODE.");
  if (
    env.PACO_AI_MODE !== "gateway" ||
    env.PACO_COACH_PROVIDER ||
    env.PACO_TEXT_GRANT === "true"
  )
    return block(
      "PACO_AI_MODE absent ou ambigu. Retirer PACO_COACH_PROVIDER et désactiver PACO_TEXT_GRANT.",
    );
  if (
    (task === "studio" || task === "studioSearch" || task === "alignment") &&
    env.PACO_STUDIO_PROVIDER &&
    env.PACO_STUDIO_PROVIDER !== "gateway"
  )
    return block(
      "Retirer PACO_STUDIO_PROVIDER historique avant activation du Studio.",
    );
  if (legacySchema(env))
    return block(
      "MONMONO_BILLING_SCHEMA historique. Vérifier les migrations avant activation.",
    );
  const auth = credentials(env, context, token);
  if (!auth.ok) return auth;
  if (env.PACO_GATEWAY_BILLING_VERIFIED !== "true")
    return block(
      "PACO_GATEWAY_BILLING_VERIFIED requis après contrôle du compte, du BYOK, des plafonds et des reprises.",
      "identity",
    );
  if (env.PACO_GATEWAY_PRIVACY_VERIFIED !== "true")
    return block(
      "PACO_GATEWAY_PRIVACY_VERIFIED requis après contrôle de la conservation et des journaux.",
      "policy",
    );
  const [variable, model, key] = tasks[task];
  if (env[variable] !== model)
    return block(
      variable + " doit correspondre au modèle validé " + model + ".",
      "model",
    );
  const verified = "PACO_GATEWAY_VERIFIED_" + key;
  if (env[verified] !== "true")
    return block(
      verified +
        " manquant ou désactivé. Vérifier le routage, la confidentialité et le tarif de ce service.",
      "policy",
    );
  if (
    (task === "speech" || task === "reply" || task === "alignment") &&
    (env.PACO_GATEWAY_PRIVATE_VOICE_ID !==
      voice.conversation_config.tts.voice_id ||
      env.PACO_GATEWAY_VOICE_RIGHTS_VERIFIED !== "true")
  )
    return block(
      "Vérifier PACO_GATEWAY_PRIVATE_VOICE_ID et PACO_GATEWAY_VOICE_RIGHTS_VERIFIED.",
      "policy",
    );
  const funding =
    task === "reply" ? (env.PACO_REPLY_FUNDING ?? "vercel") : "vercel";
  if (funding !== "vercel" && funding !== "elevenlabs")
    return block("Vérifier PACO_REPLY_FUNDING.", "policy");
  if (
    funding === "elevenlabs" &&
    (context !== "app" ||
      (env.SUPABASE_ENV === "production" && auth.identity !== "oidc") ||
      !/^[!-~]{24,512}$/.test(env.ELEVENLABS_API_KEY ?? "") ||
      (env.ELEVENLABS_VOICE_ID &&
        env.ELEVENLABS_VOICE_ID !== env.PACO_GATEWAY_PRIVATE_VOICE_ID) ||
      env.PACO_REPLY_V4_TIMBRE_VERIFIED !== "true")
  )
    return block(
      "Vérifier le compte ElevenLabs et le timbre de Paco pour les vocaux du fil.",
      "identity",
    );
  return {
    ok: true,
    model,
    ...(funding === "elevenlabs" && { replyByok: true as const }),
    provider: model.split("/")[0],
    serviceTier: "standard",
    scope: auth.scope,
    identity: auth.identity,
  };
}

let testTransport: typeof fetch | undefined;
export function installGatewayTestTransport(fake: typeof fetch | undefined) {
  if (
    fake &&
    /\[native code\]|lazyUndici/.test(Function.prototype.toString.call(fake))
  )
    throw new ProviderIssue("configuration");
  testTransport = fake;
}
function transport(env: Env, injected?: typeof fetch) {
  if (env.SUPABASE_ENV === "local") {
    const fake = injected ?? testTransport;
    if (
      !fake ||
      /\[native code\]|lazyUndici/.test(Function.prototype.toString.call(fake))
    )
      throw new ProviderIssue("configuration");
    return fake;
  }
  return injected ?? fetch;
}
type Options = {
  env?: Env;
  context?: Context;
  onGeneration?: (id: string) => Promise<void>;
  signal?: AbortSignal;
  fetch?: typeof fetch;
  beforeSend?: (bytes: number, body: Record<string, unknown>) => Promise<void>;
  onDispatch?: () => void;
};
const idPattern = /^[A-Za-z0-9][A-Za-z0-9_.:-]{3,159}$/;
export function openGateway(task: GatewayTask, options: Options = {}) {
  const { env = process.env, context = "app" } = options;
  const route = gatewayRoute(task, env, context);
  if (!route.ok) throw new ProviderIssue(route.code);
  const auth = credentials(env, context);
  if (!auth.ok) throw new ProviderIssue(auth.code);
  const replyKey = route.replyByok ? env.ELEVENLABS_API_KEY : undefined;
  const kind = tasks[task][3];
  const studio = task === "studio" || task === "studioSearch";
  const providerOptions = {
    openai: kind === "language" ? { store: false, serviceTier: "default" } : {},
    gateway: {
      only: [route.provider],
      order: [route.provider],
      ...(kind === "language" && {
        zeroDataRetention: true,
        disallowPromptTraining: true,
      }),
      ...(task === "transcription" && { disallowPromptTraining: true }),
      ...(task === "analysis" && { has: ["structured-output"] }),
    },
  };
  const deadline = AbortSignal.timeout(
    studio || task === "alignment" ? 120_000 : 35_000,
  );
  let sent = false;
  const send: typeof fetch = async (input, init) => {
    const path = String(input);
    const rest = studio && path === base + "/v1/responses";
    const headers = new Headers(init?.headers);
    if (
      sent ||
      init?.method !== "POST" ||
      typeof init.body !== "string" ||
      (!rest &&
        (path !== base + "/v4/ai/" + kind + "-model" ||
          headers.get(
            kind === "language" ? "ai-language-model-id" : "ai-model-id",
          ) !== route.model))
    )
      throw new ProviderIssue("configuration");
    sent = true;
    const signal = AbortSignal.any([
      deadline,
      ...(options.signal ? [options.signal] : []),
      ...(init.signal ? [init.signal] : []),
    ]);
    signal.throwIfAborted();
    const body = JSON.parse(init.body);
    if (
      rest &&
      (body.model !== route.model ||
        body.store !== false ||
        body.user ||
        body.metadata ||
        body.previous_response_id ||
        (body.service_tier && body.service_tier !== "default"))
    )
      throw new ProviderIssue("configuration");
    // Overwrite routing on the final wire payload. No caller tags, user, BYOK,
    // cache preference, alternate model, paid tier or cross-provider retry.
    body.providerOptions = {
      ...body.providerOptions,
      gateway: providerOptions.gateway,
    };
    if (kind === "language" && !rest)
      body.providerOptions.openai = {
        ...body.providerOptions.openai,
        store: false,
        serviceTier: "default",
      };
    const payload = JSON.stringify(body);
    headers.set("authorization", "Bearer " + auth.value);
    headers.set(
      "ai-gateway-auth-method",
      auth.identity === "oidc" ? "oidc" : "api-key",
    );
    headers.delete("x-vercel-ai-gateway-team");
    const dispatch = transport(env, options.fetch);
    await options.beforeSend?.(Buffer.byteLength(payload), body);
    signal.throwIfAborted();
    // The secret exists only in the final request to Gateway. Keep the SDK,
    // callbacks, ledger and diagnostics free of provider credentials.
    let wire = payload;
    if (replyKey) {
      const request = JSON.parse(payload);
      request.providerOptions.gateway.byok = {
        elevenlabs: [{ apiKey: replyKey }],
      };
      wire = JSON.stringify(request);
    }
    options.onDispatch?.();
    const response = await dispatch(path, {
      method: "POST",
      body: wire,
      headers,
      signal,
      redirect: "error",
      cache: "no-store",
    });
    const id = response.headers.get("x-vercel-ai-gateway-generation-id");
    if (id && idPattern.test(id)) await options.onGeneration?.(id);
    return response;
  };
  const gateway = createGateway({
    apiKey: auth.value,
    baseURL: base + "/v4/ai",
    fetch: send,
  });
  const responses = (body: Record<string, unknown>) => {
    if (!studio) throw new ProviderIssue("configuration");
    return send(base + "/v1/responses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, store: false }),
    });
  };
  return { route, gateway, providerOptions, responses };
}

export async function gatewayGeneration(
  id: string,
  scope: string,
  signal: AbortSignal,
  env: Env = process.env,
  context: Context = "app",
  injected?: typeof fetch,
) {
  const auth = credentials(env, context);
  if (!idPattern.test(id) || !auth.ok || auth.scope !== scope)
    throw new ProviderIssue("identity");
  // Status reads remain available after an emergency inference stop.
  return transport(env, injected)(
    base + "/v1/generation?id=" + encodeURIComponent(id),
    {
      method: "GET",
      signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      redirect: "error",
      cache: "no-store",
      headers: {
        authorization: "Bearer " + auth.value,
        "ai-gateway-auth-method": auth.identity === "oidc" ? "oidc" : "api-key",
      },
    },
  );
}
export function gatewayIdentity(env: Env = process.env) {
  const auth = credentials(env, "app");
  return auth.ok ? auth.identity : null;
}

// Both the AI SDK and Responses may expose attempts. Only project route
// facts into the ledger: never retain the nested upstream errors or bodies.
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const list = (v: unknown) => (Array.isArray(v) ? v.map(record) : []);
export function gatewayEvidence(metadata: unknown, route: ReadyRoute) {
  const g = record(record(metadata).gateway);
  const routing = record(g.routing);
  const models = list(routing.modelAttempts ?? g.modelAttempts);
  const selected = models.find((m) => m.success === true) ?? models.at(-1);
  const attempts = list(
    selected?.providerAttempts ??
      routing.providerAttempts ??
      g.providerAttempts ??
      routing.attempts,
  );
  const selectedProvider =
    attempts.find((a) => a.success === true) ?? attempts.at(-1);
  const provider =
    routing.finalProvider ?? selectedProvider?.provider ?? g.provider;
  const actual =
    routing.resolvedModelId ?? selected?.canonicalSlug ?? g.modelId;
  const credential =
    selectedProvider?.credentialType ??
    routing.credentialType ??
    g.credentialType;
  const flags = [g.is_byok, g.isByok, routing.isByok, routing.is_byok];
  const byok =
    flags.includes(true) ||
    credential === "byok" ||
    attempts.some((a) => a.credentialType === "byok")
      ? true
      : flags.includes(false) || credential === "system"
        ? false
        : undefined;
  const credentials = [
    g.credentialType,
    routing.credentialType,
    ...attempts.map((a) => a.credentialType),
  ];
  const expectedCredential = route.replyByok ? "byok" : "system";
  const unexpected =
    (route.replyByok
      ? route.model !== tasks.reply[1] ||
        route.provider !== "elevenlabs" ||
        byok !== true ||
        flags.includes(false)
      : byok === true) ||
    credentials.some(
      (value) => value !== undefined && value !== expectedCredential,
    ) ||
    (provider != null && provider !== route.provider) ||
    (actual != null && actual !== route.model) ||
    models.length > 1 ||
    attempts.length > 1 ||
    Number(selected?.providerAttemptCount) > 1 ||
    Number(routing.providerAttemptCount) > 1 ||
    Number(routing.modelAttemptCount) > 1;
  return { provider, actual, byok, unexpected, generationId: g.generationId };
}
