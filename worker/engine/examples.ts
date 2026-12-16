import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { emptyContent } from "../../lib/studio/content";
import { scenes } from "../../lib/studio/planning";
import { normalize } from "../video";
import { renderEpisode } from "./index";

const demo = [
  {
    ...emptyContent("Le ballon", "defi"),
    question: "Un ballon surgit. Tu regardes où ?",
    answer: "Regarde aussi d’où il vient.",
    explanation:
      "Un enfant peut surgir entre les voitures. Ralentis et observe les deux côtés.",
    scene: scenes.ballon,
    transcript:
      "Un ballon surgit. Tu regardes où ?\nMinute, je balise !\nRegarde aussi d’où il vient.\nUn enfant peut surgir entre les voitures.\nRalentis et observe les deux côtés.\nEt toi, tu l’avais repéré ?",
  },
  {
    ...emptyContent("L’épreuve pratique", "chiffre"),
    question: "Combien de manœuvres à l’examen ?",
    answer: "2 manœuvres différentes !",
    explanation:
      "Un freinage pour t’arrêter avec précision. Et une manœuvre en marche arrière.",
    scene: "Paco au premier plan, sur fond crème.",
    transcript:
      "Combien de manœuvres à l’examen ?\n2 manœuvres différentes !\nUn freinage pour t’arrêter avec précision.\nEt une manœuvre en marche arrière.\nLaquelle veux-tu retravailler ?",
    sources: [
      {
        article: "Service Public · F2828",
        url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2828",
        context: "Permis B en France · épreuve pratique",
        excerpt: "Deux manœuvres différentes",
        checkedOn: "2026-12-16",
        effectiveFrom: "",
        validUntil: "",
        reviewer: "",
        status: "pending" as const,
      },
    ],
  },
];

async function main() {
  if (!process.argv[2])
    throw Error("Indique un dossier de démonstration privé.");
  const output = resolve(process.argv[2]);
  await mkdir(output, { mode: 0o700, recursive: true });
  for (const [index, name] of ["defi", "chiffre"].entries()) {
    const rubric = index === 0 ? "defi" : "chiffre";
    const dir = await mkdtemp(join(output, ".job-"));
    const signal = new AbortController().signal;
    try {
      const data = await renderEpisode({
        rubric,
        content: demo[index],
        dir,
        signal,
        offline: true,
        onProgress: async (pct) => console.info(name, pct),
      });
      const path = join(output, name);
      for (const [file, suffix] of [
        [data.poster, ".jpg"],
        [data.manifest, ".json"],
        [data.srt, ".srt"],
        [data.vtt, ".vtt"],
      ])
        await copyFile(file, path + suffix, 1);
      console.info(await normalize(data.mp4, path + ".mp4", signal, true));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
