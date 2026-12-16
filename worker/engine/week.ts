import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { join, resolve, relative } from "node:path";
import { fingerprint } from "../../lib/studio/fingerprint";
import { simulatedScripts } from "../simulate-scripts";
import { normalize } from "../video";
import { inspectRender } from "./quality";
import { planEpisode, renderEpisode } from "./index";

async function week() {
  if (!process.argv[2])
    throw Error("Indique un dossier de démonstration privé.");
  const output = resolve(process.argv[2]);
  await mkdir(output, { mode: 0o700, recursive: true });
  if (
    (await realpath(output)) !== output ||
    !relative(process.cwd(), output).startsWith("..") ||
    ((await stat(output)).mode & 0o077) !== 0
  )
    throw Error(
      "Le dossier de démonstration doit rester privé et hors du dépôt.",
    );
  const scripts = simulatedScripts(process.argv[3]).slice(0, 7);
  for (const [index, { rubric, content }] of scripts.entries()) {
    const dir = await mkdtemp(join(output, ".job-"));
    const signal = AbortSignal.timeout(30 * 60_000);
    const name = String(index + 1).padStart(2, "0");
    try {
      console.info("Début", name, new Date());
      const data = await renderEpisode({
        rubric,
        content,
        dir,
        signal,
        offline: true,
      });
      const path = join(output, name);
      const qc = await normalize(
        data.mp4,
        join(dir, "final.mp4"),
        signal,
        true,
      );
      const { proof } = await inspectRender(
        data.manifest,
        data.poster,
        await readFile(data.vtt, "utf8"),
        await readFile(data.srt, "utf8"),
        qc,
        true,
        planEpisode(rubric, content),
        signal,
        join(dir, "final.mp4"),
      );
      for (const [file, suffix] of [
        [data.poster, ".jpg"],
        [data.manifest, ".json"],
        [data.srt, ".srt"],
        [data.vtt, ".vtt"],
        [join(dir, "final.mp4"), ".mp4"],
      ])
        await copyFile(file, path + suffix, 1);
      await writeFile(
        path + ".qc.json",
        JSON.stringify(
          { ...qc, ...proof, rubric, fingerprint: fingerprint(content) },
          null,
          2,
        ),
        { flag: "wx", mode: 0o600 },
      );
      console.info(name, qc);
    } catch (error) {
      console.error(name, error);
      process.exitCode = 1;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}

week().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
