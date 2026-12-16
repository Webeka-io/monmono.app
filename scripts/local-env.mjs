import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

// Utilisation locale uniquement. Aucun secret sur stdout ou stderr, même en cas d'erreur.
if (process.env.VERCEL || !existsSync("supabase/config.toml")) {
  throw new Error("À lancer à la racine du dépôt en développement local.");
}

const result = spawnSync("supabase", ["status", "-o", "json"], {
  encoding: "utf8",
});
if (result.status !== 0) {
  throw new Error(
    "Supabase CLI manque ou la pile locale est arrêtée. Voir docs/local.md.",
  );
}
let local;
try {
  local = JSON.parse(result.stdout);
} catch {
  throw new Error("La CLI Supabase n’a pas renvoyé un état JSON lisible.");
}
if (
  local.API_URL !== "http://127.0.0.1:54321" ||
  !local.PUBLISHABLE_KEY ||
  !local.SECRET_KEY
) {
  throw new Error(
    "Configuration de Supabase local inattendue. Vérifie la version de la CLI.",
  );
}

const config = {
  APP_URL: "http://127.0.0.1:3000",
  SUPABASE_ENV: "local",
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: local.SECRET_KEY,
  PILOT_ENABLED: "true",
  BILLING_ENABLED: "false",
};
const path = ".env.local";
if (existsSync(path)) {
  console.info("Fichier .env.local existant conservé.");
} else {
  const values = Object.entries(config).map(
    ([name, value]) => name + "=" + value,
  );
  writeFileSync(path, values.join("\n") + "\n", { mode: 0o600, flag: "wx" });
  console.info("Fichier .env.local créé pour Supabase local.");
}
