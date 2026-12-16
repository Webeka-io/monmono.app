import { test } from "node:test";
import assert from "node:assert/strict";
import { captions } from "../lib/studio/captions";

test("Les imports SRT et VTT gardent leurs accents et refusent les repères hors vidéo", () => {
  const valid =
    "1\r\n00:00:00,280 --> 00:00:01,350\r\nÀ l’examen <ici>\r\n\r\n2\r\n00:00:01,490 --> 00:00:03,000\r\nLe détail";
  const result = captions(valid, 3000);
  assert.equal(
    result.vtt,
    "WEBVTT\n\n00:00:00.280 --> 00:00:01.350\nÀ l’examen &lt;ici&gt;\n\n00:00:01.490 --> 00:00:03.000\nLe détail\n",
  );
  assert.equal(
    captions("WEBVTT\n\n00:00.220 --> 00:01.250\nPaco", 3000).error,
    null,
  );
  assert.ok(captions(valid, 2000).error);
  assert.ok(captions(valid.replace("490", "090"), 3000).error);
  assert.equal(captions("Voix sur les prises", 18000).vtt, null);
});
