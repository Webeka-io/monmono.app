import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  audit,
  edition,
  examen,
  oral,
  oralComplet,
  programme,
  provenance,
} from "../lib/v2/catalogue";
import {
  itemSchema,
  oralSchema,
  programmeSchema,
} from "../lib/v2/editorial-schema";
import rawProgramme from "../lib/v2/data/programme.json";
import { objectives } from "../lib/v2/objectives";
import { adaptSituation, practiceTip } from "../lib/v2/programme-cases";

const checked = new Date("2026-12-16T12:00:00Z");
const expired = new Date("2027-03-16T00:00:00Z");

test("V2 · quatre grilles, chaque situation conserve son identifiant et sa réponse", () => {
  const blocks = programme(checked);
  assert.deepEqual(
    blocks.map((b) => b.objectifs.length),
    [9, 7, 9, 7],
  );
  const ids = new Set<string>(),
    scenarios = new Set<string>();
  for (const [i, b] of blocks.entries()) {
    const raw = rawProgramme[i];
    for (const [j, obj] of b.objectifs.entries()) {
      assert.equal(obj.id, raw.objectifs[j].id);
      assert.ok(practiceTip(obj.id).trap);
      assert.ok(practiceTip(obj.id).practice);
      const mapped = objectives.find((x) => x.id === obj.id);
      assert.equal(mapped?.theme, obj.theme);
      assert.equal(mapped?.block, b.id);
      assert.equal(mapped?.skillV1, obj.skillV1);
      for (const [k, item] of [obj, obj.variante].entries()) {
        const origin = k === 0 ? raw.objectifs[j] : raw.objectifs[j].variante;
        assert.equal(item.exerciceId, origin.exerciceId);
        assert.equal(item.id, obj.id);
        assert.equal(item.reponse, origin.reponse);
        assert.equal(item.choix.length, 3);
        assert.ok(
          item.sources.length && item.avecMonMoniteur && item.autoEvaluation,
        );
        ids.add(item.exerciceId);
        scenarios.add(item.situation);
        if (obj.id === "C1.6") {
          const a = adaptSituation(item, "auto"),
            m = adaptSituation(item, "manual");
          assert.notEqual(a.situation, m.situation);
          assert.equal(a.reponse, m.reponse);
          assert.doesNotMatch(JSON.stringify(a), /embrayage|débrayer/i);
        }
      }
    }
  }
  assert.equal(ids.size, 64);
  assert.equal(scenarios.size, 64);
});

test("V2 · les 100 entrées ordonnées ont leurs deux références exactes et réciproques", () => {
  const bank = oral(checked);
  assert.equal(oralComplet.series.length, 100);
  assert.equal(bank.vehicule.length, 63);
  assert.equal(bank.secours.length, 33);
  assert.deepEqual(bank.series, oralComplet.series);
  for (const type of ["VI", "VE"])
    assert.equal(bank.series.filter((x) => x.type === type).length, 50);
  for (const [i, s] of bank.series.entries()) {
    assert.equal(s.numero, String((i + 1) % 100).padStart(2, "0"));
    assert.ok(
      bank.vehicule
        .find((x) => x.type === s.type && x.id === s.vehiculeId)
        ?.numeros.includes(s.numero),
    );
    assert.ok(
      bank.secours
        .find((x) => x.id === s.secoursId)
        ?.numeros.includes(s.numero),
    );
  }
  assert.equal(bank.series.filter((x) => x.renvoi).length, 7);
  const rows = audit(checked);
  for (const [id, vehicle, aid, vPage, sPage, aPage] of [
    ["00", "ve-66", "ps-44", 39, 39, 39],
    ["01", "vi-01", "ps-01", 2, 2, 2],
    ["09", "vi-09", "ps-09", 5, 6, 5],
    ["11", "vi-09", "ps-11", 5, 6, 6],
    ["18", "ve-18", "ps-18", 8, 8, 9],
    ["41", "vi-41", "ps-41", 18, 18, 17],
    ["59", "vi-59", "ps-36", 24, 24, 24],
    ["76", "ve-18", "ps-17", 30, 30, 30],
    ["97", "vi-59", "ps-22", 38, 38, 38],
  ] as const) {
    const n = bank.series.find((s) => s.numero === id)!;
    assert.equal(n.vehiculeId, vehicle);
    assert.equal(n.secoursId, aid);
    const review = rows.find((r) => r.id === id)!;
    const { pages } = review.data as {
      pages: Record<string, { numero: string; page: number }>;
    };
    assert.deepEqual(pages.origine, { numero: id, page: n.page });
    for (const [part, page] of [
      ["verification", vPage],
      ["securite", sPage],
      ["secours", aPage],
    ] as const) {
      assert.deepEqual(pages[part], { numero: n.renvoi?.[part] ?? id, page });
      assert.ok(
        review.sources.includes(provenance.origine.banque + "#page=" + page),
      );
    }
  }
});

test("V2 · les corrections sensibles ont une preuve précise et une trace de l’écart", () => {
  const bank = oral(checked);
  const vehicle = (id: string) => bank.vehicule.find((v) => v.id === id)!;
  assert.equal(examen(checked).manoeuvres.length, 7);
  const cards = examen(checked).reperes;
  assert.equal(cards.length, 8);
  assert.match(
    cards.find((c) => c.id === "exam-points-oral")!.sources[0],
    /LEGIARTI000045902421$/,
  );
  assert.match(vehicle("vi-17").vigilance!, /facultatif/);
  assert.match(vehicle("vi-17").attendus[0], /0,2 g.*seuil inclus/);
  assert.match(vehicle("ve-40").sources[0], /LEGIARTI000053003556$/);
  assert.match(
    vehicle("ve-40").attendus[0],
    /majeure.*contre-visite.*partiellement.*mineure/,
  );
  assert.match(
    vehicle("vi-53").attendus[0],
    /cinq jours ouvrés.*contrat.*plus long/,
  );
  assert.doesNotMatch(vehicle("vi-33").attendus[0], /débray/);
  const alert = bank.secours.find((c) => c.id === "ps-22")!;
  assert.deepEqual(alert.numeros, ["22", "58", "80", "97", "98"]);
  assert.match(
    alert.attendus.join(" "),
    /sirènes du SAIP.*FR-Alert.*ancienne application SAIP/,
  );
  assert.match(alert.sources[0], /PSC_juillet-2026.pdf#page=8/);
  for (const card of bank.secours)
    assert.ok(card.sources.some((url) => /\.gouv\.fr\//.test(url)));
  const reviews = audit(checked);
  assert.equal(reviews.length, 275);
  assert.ok(
    reviews.every(
      (x) =>
        x.version === edition &&
        x.status === "published" &&
        x.checkedAt === "2026-12-16" &&
        x.expiresAt === "2027-03-16",
    ),
  );
  assert.equal(provenance.verifiedAt, null);
  assert.notDeepEqual(
    vehicle("vi-53"),
    oralComplet.vehicule.find((x) => x.id === "vi-53"),
  );
});

test("V2 · les schémas refusent mauvais indices, collisions, schémas de liens douteux et renvois en cascade", () => {
  const original = structuredClone(rawProgramme);
  original[0].objectifs[0].reponse = 3;
  assert.equal(programmeSchema.safeParse(original).success, false);
  const broken = structuredClone(oralComplet);
  broken.series[8].renvoi!.secours = "12";
  assert.equal(oralSchema.safeParse(broken).success, false);
  const collision = structuredClone(oralComplet);
  collision.vehicule[0] = collision.vehicule[1];
  assert.equal(oralSchema.safeParse(collision).success, false);
  const card = oralComplet.secours[0];
  for (const link of [
    "http://www.service-public.gouv.fr/",
    "https://user@www.service-public.gouv.fr/",
    "https://www.service-public.gouv.fr:8443/",
    "xxx",
  ]) {
    assert.equal(
      itemSchema.safeParse({
        kind: "secours",
        data: { ...card, sources: [link] },
      }).success,
      false,
    );
  }
  assert.equal(
    itemSchema.safeParse({ kind: "vehicule", data: card }).success,
    false,
  );
});

test("V2 · un changement de fond, de source, de statut ou d’indice retire les fiches liées avant toute diffusion", () => {
  // Le processus isolé substitue des données en mémoire uniquement, avant le premier import.
  const report = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--eval",
        `
   const oralData=require("./lib/v2/data/oral.json");
   oralData.secours[0].attendus[0]="Fiche à relire";
   oralData.vehicule[1].sources=["https://www.legifrance.gouv.fr.exemple.invalid/"];
   require("./lib/v2/oral-help.ts").oralHelp["ve-66"][1]="Indice à relire";
   require("./lib/v2/editorial-manifest.json").held["ve-40"]={status:"correction",reason:"Doute éditorial"};
   require("./lib/v2/data/programme.json")[1].objectifs[5].variante.explication="À corriger";
   const {oral,audit,programme}=require("./lib/v2/catalogue.ts");
   const date=new Date("${checked.toISOString()}");
   const bank=oral(date);
   console.log(JSON.stringify({
     numbers:bank.series.map(s=>s.numero),
     vehicle:bank.vehicule.map(v=>v.id),
     aid:bank.secours.map(v=>v.id),
     refs:bank.secours.flatMap(v=>v.numeros),
     correction:audit(date).find(r=>r.id==="ve-40").status,
     objectives:programme(date).flatMap(b=>b.objectifs.map(x=>x.id))
   }));
 `,
      ],
      { encoding: "utf8" },
    ),
  );
  for (const n of ["01", "38", "65", "86", "03", "67", "66", "00", "40"]) {
    assert.ok(!report.numbers.includes(n));
    assert.ok(!report.refs.includes(n));
  }
  assert.ok(report.numbers.includes("09"));
  assert.ok(!report.vehicle.includes("ve-40"));
  assert.ok(!report.aid.includes("ps-01"));
  assert.equal(report.correction, "correction");
  assert.ok(!report.objectives.includes("C2.6"));
  assert.ok(report.objectives.includes("C2.5"));
});

test("V2 · un cache, une mutation de retour ou une date future ne prolongent pas une publication", () => {
  const before = oral(new Date(expired.getTime() - 1));
  assert.equal(before.series.length, 100);
  before.vehicule[0].attendus[0] = "altéré";
  assert.notEqual(oral(checked).vehicule[0].attendus[0], "altéré");
  for (const d of [expired, new Date("2026-12-15T23:59:59Z")]) {
    assert.equal(oral(d).series.length, 0);
    assert.equal(oral(d).vehicule.length, 0);
    assert.equal(oral(d).secours.length, 0);
    assert.equal(programme(d).flatMap((b) => b.objectifs).length, 0);
    assert.deepEqual(examen(d), { manoeuvres: [], reperes: [] });
  }
  assert.ok(audit(expired).every((r) => r.status === "expired"));
  assert.ok(audit(checked).every((r) => r.status === "published"));
});
