import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

// Cette commande d'exploitation ne doit jamais pouvoir cibler un projet hébergé.
const config = z
  .object({
    SUPABASE_ENV: z.literal("local"),
    NEXT_PUBLIC_SUPABASE_URL: z.literal("http://127.0.0.1:54321"),
    SUPABASE_SECRET_KEY: z.string().min(1),
  })
  .safeParse(process.env);
if (process.env.VERCEL || !config.success) {
  throw new Error("Commande réservée à Supabase local. Vérifie .env.local.");
}

const args = z
  .tuple([z.enum(["grant", "revoke"]), z.uuid()])
  .safeParse(process.argv.slice(2));
if (!args.success) {
  throw new Error(
    "Exécuter node --env-file=.env.local scripts/local-pilot.mjs grant|revoke UUID",
  );
}

const [action, userId] = args.data;
const supabase = createClient(
  config.data.NEXT_PUBLIC_SUPABASE_URL,
  config.data.SUPABASE_SECRET_KEY,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  },
);
const { data: identity, error: lookupError } =
  await supabase.auth.admin.getUserById(userId);
if (lookupError || !identity.user.email_confirmed_at) {
  throw new Error("Compte de test introuvable ou non confirmé.");
}

const pilot = action === "grant";
const { data, error } = await supabase
  .from("entitlements")
  .upsert({ user_id: userId, pilot }, { onConflict: "user_id" })
  .select("pilot")
  .single();
if (error || data?.pilot !== pilot) {
  throw new Error("Modification du droit pilote non confirmée.");
}
console.info(
  pilot ? "Accès pilote activé en local." : "Accès pilote révoqué en local.",
);
