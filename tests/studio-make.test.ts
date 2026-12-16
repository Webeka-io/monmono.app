import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { POST as claim } from "@/app/api/studio-paco/make/v1/claim/route";
import { POST as result } from "@/app/api/studio-paco/make/v1/result/route";
import {
  parisWindow,
  readForm,
  tokenHash,
  verifyToken,
  validateSignedExport,
  validExternalId,
  makeError,
} from "@/lib/studio/make-http";
import { StudioError } from "@/lib/studio/db";

function request(body: string, headers?: Record<string, string>) {
  return new Request("https://monmono.app/api/studio-paco/make/v1/claim", {
    method: "POST",
    body,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      ...headers,
    },
  });
}

test("Make · créneau civil parisien en hiver, en été et les jours de changement d’heure", () => {
  for (const [day, hour] of [
    ["2030-01-15", 17],
    ["2030-07-14", 16],
    ["2030-03-31", 16],
    ["2030-10-27", 17],
  ] as const) {
    const start = Date.parse(day + "T" + hour + ":00:00Z");
    assert.equal(parisWindow(new Date(start - 1)).open, false);
    assert.deepEqual(parisWindow(new Date(start)), {
      day,
      open: true,
      closed: false,
    });
    assert.equal(parisWindow(new Date(start + 1799999)).open, true);
    assert.equal(parisWindow(new Date(start + 1800000)).closed, true);
  }
  assert.equal(parisWindow(new Date("2030-07-14T22:00:00Z")).day, "2030-07-15");
});

test("Make · formulaires stricts, paramètres dupliqués, encodage, taille et authentification", async () => {
  const schema = z.strictObject({ day: z.string() });
  for (const body of [
    "day=abc&day=def",
    "day=abc&d%61y=abc",
    "day=%aa",
    "day=%xz",
    "day=%0",
    "day=x&foo=abc",
    "day=x&",
    "day",
    "d",
    "day=" + "a".repeat(4093),
  ]) {
    await assert.rejects(readForm(request(body), schema), StudioError);
  }
  assert.deepEqual(await readForm(request("day=abc"), schema), { day: "abc" });
  await assert.rejects(
    readForm(
      request("day=abc", { "Content-Type": "application/json" }),
      schema,
    ),
    StudioError,
  );
  const key = randomBytes(32).toString("base64url");
  process.env.PACO_MAKE_KEY = key;
  try {
    assert.equal((await claim(request("day=1"))).status, 401);
    assert.equal(
      (await claim(request("day=1", { "X-Paco-Key": key + "a" }))).status,
      401,
    );
    assert.equal(
      (await claim(request("day=1", { "X-Paco-Key": key }))).status,
      400,
    );
    assert.equal(
      (await result(request("day=1", { "X-Paco-Key": key }))).status,
      401,
    );
    delete process.env.PACO_MAKE_KEY;
    assert.equal((await claim(request("day=1"))).status, 503);
    assert.equal(verifyToken(key, tokenHash(key)), true);
    assert.equal(verifyToken(key + "A", tokenHash(key)), false);
    assert.equal((await makeError(new Error(key)).text()).includes(key), false);
  } finally {
    delete process.env.PACO_MAKE_KEY;
  }
});

test("Make · URL signée HTTPS liée au bucket, au projet et au fichier exact", () => {
  const path = randomUUID() + "/" + randomUUID() + ".mp4";
  const origin = "https://testlocal.supabase.co";
  const url =
    origin + "/storage/v1/object/sign/paco-exports/" + path + "?token=fake";
  assert.equal(validateSignedExport(url, path, origin), url);
  for (const invalid of [
    url.replace("https", "http"),
    url.replace(origin, origin + ".example.test"),
    url.replace("paco-exports", "paco-imports"),
    url.replace(path, "../" + path),
    url.replace(path, randomUUID() + "/" + randomUUID() + ".mp4"),
    url + "&token=other",
    url + "#frag",
    url.replace("fake", ""),
  ])
    assert.throws(
      () => validateSignedExport(invalid, path, origin),
      StudioError,
    );
  assert.ok(validExternalId("youtube", "fg-_807HJs3"));
  assert.ok(validExternalId("facebook", "1431622363375808"));
  assert.ok(!validExternalId("instagram", "https://example.test/1"));
});

test("Make accepte uniquement les deux origines Mon Mono, sans alias de preview", async () => {
  const { makeOrigin } = await import("../lib/studio/make-http");
  for (const origin of ["https://monmono.app", "https://www.monmono.app"])
    assert.ok(makeOrigin(new Request(origin)));
  for (const origin of [
    "http://www.monmono.app",
    "https://monmonoapp.vercel.app",
    "https://www.monmono.app.invalid",
  ])
    assert.equal(makeOrigin(new Request(origin)), false);
});
