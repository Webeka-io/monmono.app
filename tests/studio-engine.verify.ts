// Explicit check for the private renders. Unit tests need neither FFmpeg nor kit files.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

if (!process.argv[2]) throw Error("Indique le répertoire des deux exemples.");
for (const name of ["defi", "chiffre"]) {
  const path = resolve(process.argv[2], name);
  const read = (suffix: string) => readFileSync(path + suffix, "utf8");
  const info = JSON.parse(read(".json"));
  const probe = JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_streams",
        "-show_format",
        "-of",
        "json",
        path + ".mp4",
      ],
      { encoding: "utf8" },
    ),
  );
  assert.equal(info.offline, true);
  assert.match(probe.format.tags.comment, /PACO_TEST_ONLY/);
  const [v, a] = probe.streams;
  assert.deepEqual(
    [v.width, v.height, v.r_frame_rate, v.codec_name, v.pix_fmt],
    [1080, 1920, "30/1", "h264", "yuv420p"],
  );
  assert.deepEqual(
    [a.codec_name, a.channels, a.sample_rate],
    ["aac", 2, "48000"],
  );
  assert.equal(Number(v.nb_frames), info.outro.last);
  assert.equal(info.outro.last - info.outro.first, 138);
  assert.equal(info.shots.at(-1).last, info.outro.first);
  assert.equal(info.shots[0].kind, "question");
  const vtt = read(".vtt");
  const srt = read(".srt");
  assert.match(vtt, /^WEBVTT/);
  for (const text of [srt, vtt]) {
    assert.equal(text.match(/monmono\.app/gi)?.length, 1);
    assert.doesNotMatch(text, /t[’']as vu le piège/i);
    assert.equal(
      text.match(/Minute, je balise !/g)?.length ?? 0,
      name === "defi" ? 1 : 0,
    );
  }
  let frame = 0;
  for (const shot of info.shots) {
    assert.equal(shot.first, frame);
    assert.ok(
      shot.sample >= frame * 1600 && shot.endSample <= shot.last * 1600,
    );
    frame = shot.last;
    if (shot.kind !== "countdown") {
      assert.ok(
        shot.marks.length > 0 &&
          srt.includes(shot.text) &&
          vtt.includes(shot.text),
      );
    }
  }
  if (name === "defi") {
    const [question, timer, reaction] = info.shots;
    assert.equal(timer.kind, "countdown");
    assert.equal(timer.last - timer.first, 120);
    assert.equal(timer.sample, question.endSample);
    assert.equal(reaction.text, "Minute, je balise !");
    assert.equal(reaction.sample - question.endSample, 4 * 48000);
  }
  console.info(
    name,
    frame + 138,
    "images, piste audio, signature et sous-titres vérifiés.",
  );
}
