/** Private, silent review drafts generated entirely from the reviewed catalogue. */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  readFileSync,
  mkdirSync,
  realpathSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { exercises, skills } from "../lib/catalog";
import {
  audit,
  oral,
  programme,
  examen,
  type Review,
} from "../lib/v2/catalogue";

const sha = (s: Buffer | string) =>
  createHash("sha256").update(s).digest("hex");
type Kind = Review["kind"] | "exercise";
type Caption = { fromMs: number; toMs: number; label: string; text: string };
type Step = [string, string];
type Oral = ReturnType<typeof oral>;
type Card = Oral["vehicule"][number] | Oral["secours"][number];
const file = (kind: Kind, id: string) => {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error("Identifiant non pris en charge");
  return kind + "--" + id + ".mp4";
};
function steps(c: Card): Step[] {
  const result: Step[] = [];
  if ("verification" in c) {
    result.push(
      ["La vérification", c.verification],
      ["Le geste", c.repere],
      ["Sécurité routière", c.question],
    );
  } else result.push(["Premiers secours", c.question]);
  result.push(["À retenir", c.attendus.join(" ")]);
  if (c.vigilance) result.push(["Point de vigilance", c.vigilance]);
  return result;
}
function timeline(entries: Step[]) {
  let t = 0;
  const captions: Caption[] = entries.map(([label, text]) => {
    if (!text?.trim()) throw Error("Sous-titre vide");
    const fromMs = t;
    // About 140 words/minute, with time to settle on each new screen.
    t +=
      Math.max(
        4,
        Math.ceil(
          Math.max(text.length / 15, text.split(/\s+/).length * 0.42) + 1.4,
        ),
      ) * 1000;
    return { fromMs, toMs: t, label, text };
  });
  return { captions, durationMs: t };
}
export function plans(date = new Date()) {
  const reviews = audit(date).filter((r) => r.status === "published");
  const records = new Map(reviews.map((r) => [r.id, r]));
  const bank = oral(date);
  const cases = programme(date).flatMap((b) =>
    b.objectifs.flatMap((o) => [o, o.variante]),
  );
  const exam = examen(date);
  const v2 = reviews.map((r) => {
    const { kind, id, title, digest } = r;
    const sources = [...r.sources],
      links: string[] = [];
    const details = (theme: string, heading: string, entries: Step[]) => ({
      kind,
      id,
      title,
      theme,
      heading,
      file: file(kind, id),
      digest,
      sources: Array.from(new Set(sources)),
      links,
      ...timeline(entries),
    });
    switch (kind) {
      case "situation": {
        const c = cases.find((x) => x.exerciceId === id)!;
        return details(c.theme, title, [
          ["La situation", c.situation],
          ["À toi de jouer", c.question],
          ["La réponse", c.choix[c.reponse]],
          ["Pourquoi ?", c.explication],
          ["Avec ton moniteur", c.avecMonMoniteur],
        ]);
      }
      case "manoeuvre": {
        const m = exam.manoeuvres.find((x) => x.id === id)!;
        return details("Manœuvres", title, [
          ["Après la leçon", m.question],
          ["Observe", m.observation],
          ["Avec ton moniteur", m.avecMonMoniteur],
        ]);
      }
      case "repere": {
        const c = exam.reperes.find((x) => x.id === id)!;
        return details("Jour J", "L’épreuve pratique", [
          ["Jour J", c.question],
          ["La réponse", c.reponse],
        ]);
      }
      case "serie": {
        const s = bank.series.find((x) => x.numero === id)!;
        const vehicle = bank.vehicule.find((x) => x.id === s.vehiculeId)!;
        const rescue = bank.secours.find((x) => x.id === s.secoursId)!;
        for (const c of [vehicle, rescue]) {
          const linked = records.get(c.id);
          if (!linked || !c.numeros.includes(id))
            throw Error("Série incomplète " + id);
          links.push(file(linked.kind, linked.id));
          sources.push(...linked.sources);
        }
        return details("Oral du permis", "Série " + id, [
          ...steps(vehicle),
          ...steps(rescue),
        ]);
      }
      case "secours":
      case "vehicule": {
        const card = bank[kind].find((x) => x.id === id)!;
        const s = bank.series.find((x) => card.numeros.includes(x.numero))!;
        links.push(...card.numeros.map((n) => file("serie", n)));
        return details(
          kind === "secours"
            ? "Premiers secours"
            : card.id.startsWith("vi-")
              ? "Intérieur du véhicule"
              : "Extérieur du véhicule",
          kind === "secours" ? s.secours : s.verification,
          steps(card),
        );
      }
    }
  });
  const v1 = exercises
    .filter((x) => x.status === "published")
    .map((c) => {
      const entries: Step[] = [["À toi de jouer", c.question]];
      if (c.choices.length) entries.push(["La réponse", c.choices[c.answer]]);
      entries.push(
        ["La correction", c.correction],
        ["Conseil de Paco", c.explanation],
      );
      return {
        kind: "exercise" as const,
        id: c.id,
        title: c.title,
        heading: c.title,
        theme: skills[c.skill],
        file: file("exercise", c.id),
        digest: sha(JSON.stringify(c)),
        links: [] as string[],
        sources: c.source ? [c.source.url] : [],
        ...timeline(entries),
      };
    });
  const rows = [...v1, ...v2];
  if (new Set(rows.map((r) => r.file)).size !== rows.length)
    throw Error("Nom vidéo en double");
  return rows.map((r) => ({ ...r, renderDigest: sha(JSON.stringify(r)) }));
}
export type RecapPlan = ReturnType<typeof plans>[number];
export type Recap = RecapPlan & {
  sha256: string;
  bytes: number;
  width: number;
  height: number;
  frames: number;
};
function main() {
  const [target, option] = process.argv.slice(2);
  if (
    !target ||
    process.argv.length > 4 ||
    (option && option !== "--verify" && option !== "--sample")
  )
    throw Error(
      "Usage · tsx worker/recaps.ts DOSSIER_PRIVÉ [--verify|--sample]",
    );
  if (
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.NODE_ENV === "production" ||
    (process.env.SUPABASE_ENV && process.env.SUPABASE_ENV !== "local") ||
    !relative(realpathSync("."), resolve(target)).startsWith("../")
  )
    throw Error("Dossier privé hors dépôt et environnement local requis.");
  if (option !== "--verify")
    mkdirSync(target, { recursive: true, mode: 0o700 });
  const dir = realpathSync(target);
  if (!relative(realpathSync("."), dir).startsWith("../"))
    throw Error("Dossier privé hors dépôt et environnement local requis.");
  const catalog = plans();
  const items =
    option === "--sample"
      ? catalog.filter(
          (r, i) => catalog.findIndex((v) => v.kind === r.kind) === i,
        )
      : catalog;
  const verify = option === "--verify",
    index = join(dir, "index.json");
  if (
    !verify &&
    (existsSync(index) || items.some((r) => existsSync(join(dir, r.file))))
  )
    throw Error("Choisis un dossier vide pour garder les rendus existants.");
  const result = spawnSync(
    "python3",
    [resolve("worker/recap-painter.py"), dir, verify ? "verify" : "render"],
    {
      input: JSON.stringify(items),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "inherit"],
      maxBuffer: 4 * 1024 * 1024,
      env: {
        NODE_ENV: "test",
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        LC_ALL: "C.UTF-8",
        PYTHONUTF8: "1",
        PYTHONDONTWRITEBYTECODE: "1",
        OPENBLAS_NUM_THREADS: "1",
      },
    },
  );
  if (result.status !== 0) throw Error("Contrôle des mémos interrompu");
  const checks = JSON.parse(result.stdout) as Pick<
    Recap,
    "file" | "durationMs" | "width" | "height" | "frames"
  >[];
  if (checks.length !== items.length) throw Error("Lot incomplet");
  const videos: Recap[] = items.map((item, i) => {
    const check = checks[i],
      bytes = readFileSync(join(dir, item.file));
    if (
      check.file !== item.file ||
      check.durationMs !== item.durationMs ||
      check.width !== 540 ||
      check.height !== 960 ||
      check.frames < item.captions.length
    )
      throw Error("Contrôle invalide · " + item.file);
    return { ...item, ...check, sha256: sha(bytes), bytes: bytes.length };
  });
  if (verify) {
    const old = JSON.parse(readFileSync(index, "utf8"));
    if (
      old.version !== 1 ||
      old.testOnly !== true ||
      old.publishable !== false ||
      old.audio !== false ||
      JSON.stringify(old.items) !== JSON.stringify(videos)
    )
      throw Error("Catalogue ou signatures modifiés.");
  } else
    writeFileSync(
      index,
      JSON.stringify(
        {
          version: 1,
          testOnly: true,
          publishable: false,
          audio: false,
          generatedAt: new Date().toISOString(),
          items: videos,
        },
        null,
        2,
      ),
      { mode: 0o600, flag: "wx" },
    );
  console.info(
    videos.length +
      " mémos privés vérifiés · " +
      videos.reduce((n, x) => n + x.bytes, 0) +
      " octets",
  );
}
if (/^recaps\.[cm]?[jt]s$/.test(basename(process.argv[1] ?? ""))) main();
