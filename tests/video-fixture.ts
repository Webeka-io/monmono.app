import { createHash, randomUUID } from "node:crypto";
import { demoDossier } from "../worker/library-demo";
import { manifestHash, v2Hash } from "@/lib/studio/kit";
import type { Brief, Dossier } from "@/lib/library/catalogue";
import type { Media } from "@/lib/library/types";

// Synthetic provider/storage contract, not video. Only for the disposable
// test database; no reference movie, kit or generated binary is used.
export function testBytes(path: string) {
  return Buffer.from("PACO_TEST_ONLY " + path);
}
export function testDossier(brief: Brief): Dossier {
  const d = demoDossier(brief);
  for (const s of d.sources) s.context = "Épreuve sur base de test · France";
  return d;
}
export function testMedia(dossier: Dossier, versionId: string): Media {
  const path = (suffix: string) => versionId + "/" + randomUUID() + suffix;
  function clip(durationMs: number, transcript: string) {
    const key = path(".mp4");
    return {
      path: key,
      durationMs,
      transcript,
      sha256: createHash("sha256").update(testBytes(key)).digest("hex"),
      vtt:
        "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n" +
        transcript.replaceAll("\n", " ") +
        "\n",
    };
  }
  const master = clip(dossier.seconds * 1000, dossier.transcript);
  const poster = path(".jpg");
  const challenge = dossier.format === "defi";
  return {
    master,
    poster,
    ...(challenge
      ? {
          question: clip(5000, dossier.question),
          correction: clip(
            master.durationMs - 9000,
            dossier.beats
              .slice(1)
              .map((b) => b.text)
              .join("\n"),
          ),
        }
      : {}),
    chapters: [
      { ms: 0, title: "Départ" },
      { ms: 11000, title: "Les repères" },
      { ms: 15000, title: "En leçon" },
    ],
    technical: {
      ok: true,
      testOnly: false,
      marked: false,
      voiceId: "2obo5BDZJao0uNveDo1G",
      outroFrames: 138,
      appRig: v2Hash,
      kit: manifestHash,
      sha256: master.sha256,
      posterSha256: createHash("sha256")
        .update(testBytes(poster))
        .digest("hex"),
      scene: dossier.id,
      countdownFrames: challenge ? 120 : 0,
    },
  };
}
