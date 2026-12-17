"use client";
import { useState } from "react";
import { Scale, Save, Calculator } from "lucide-react";
import { catalogue, codes } from "@/lib/billing/catalogue";
import {
  actualMix,
  exhaustion,
  fixedLabels,
  reference,
  scenarioSchema,
  simulate,
  type Scenario,
  type StressRates,
} from "@/lib/profit/simulator";
import { Fraction } from "@/lib/profit/math";
import s from "./Simulator.module.css";

type Props = {
  mix?: [number, number, number];
  tariffs?: StressRates;
  variants?: { name: string; scenario: Scenario }[];
  saveAction?: (name: string, scenario: Scenario) => Promise<void>;
};
const qty = (n: number) => n.toLocaleString("fr-FR");
const eur = (n: number, signed = false, digits = 2) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(new Fraction(n, 10 ** (6 - digits)).round() / 10 ** digits);
function fieldNumber(str: string, precision: number) {
  const raw = str.trim().replace(",", ".");
  if (!/^\d{1,8}(?:\.\d*)?$/.test(raw)) return NaN;
  const [whole, fraction = ""] = raw.split(".");
  return fraction.length > precision
    ? NaN
    : Number(whole + fraction.padEnd(precision, "0"));
}
function Field({
  label,
  value,
  unit = "",
  digits = 0,
  change,
}: {
  label: string;
  value: number;
  unit?: string;
  digits?: number;
  change: (n: number) => void;
}) {
  const [editing, set] = useState<string | null>(null);
  return (
    <label className={s.field}>
      {label}
      <span>
        <input
          type="text"
          inputMode={digits ? "decimal" : "numeric"}
          aria-label={unit ? label + " (" + unit + ")" : label}
          aria-invalid={!Number.isFinite(value)}
          value={
            editing ??
            (Number.isFinite(value)
              ? String(value / 10 ** digits).replace(".", ",")
              : "")
          }
          onChange={(event) => {
            const str = event.target.value;
            set(str);
            change(fieldNumber(str, digits));
          }}
          onBlur={() => set(null)}
        />
        {unit && <b aria-hidden="true">{unit}</b>}
      </span>
    </label>
  );
}
// In the optional comparison and stress tables a blank draft must not
// invalidate the whole simulation and unmount the input being edited.
function CountInput({
  value,
  min,
  max,
  change,
}: {
  value: number;
  min: number;
  max: number;
  change: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={1}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = e.target.valueAsNumber;
        if (Number.isInteger(n) && n >= min && n <= max) change(n);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
const stratum = ["Mensuel", "Trimestre", "Semestre"];
function replace<T extends number[]>(arr: T, index: number, value: number): T {
  const copy = arr.slice() as T;
  copy[index] = value;
  return copy;
}
function Summary({ scenario }: { scenario: Scenario }) {
  const r = simulate(scenario);
  return (
    <div className={s.hero} aria-live="polite">
      <div>
        <small>Résultat mensuel simulé</small>
        <strong>{eur(r.result, true)}</strong>
        <p>
          {qty(r.paid)} Premium · {qty(r.free)} gratuits
        </p>
      </div>
      <div>
        <small>Équilibre</small>
        {r.gap === null ? (
          <p>
            {!scenario.conversion && scenario.mode !== "independent"
              ? "Avec 0 % de Premium, seuls les coûts restent."
              : "Aucun seuil atteignable à ces conditions"}
          </p>
        ) : (
          <>
            <strong>{qty(r.threshold!)} abonnés</strong>
            <p>
              {r.gap ? qty(r.gap) + " à trouver" : "Seuil atteint"} ·{" "}
              {qty(r.usersNeeded!)} actifs au seuil
            </p>
          </>
        )}
      </div>
      <div>
        <small>Contribution par Premium</small>
        <strong>{eur(r.contribution)}</strong>
        <p>
          {scenario.mode === "independent"
            ? "Gratuits en charge fixe"
            : "Coût des gratuits inclus"}{" "}
          · avant publicité
        </p>
      </div>
    </div>
  );
}

function Details({
  scenario,
  change,
  tariffs,
}: {
  scenario: Scenario;
  change: (patch: Partial<Scenario>) => void;
  tariffs?: StressRates;
}) {
  const r = simulate(scenario);
  const stress = exhaustion(scenario, tariffs);
  return (
    <>
      <div className={s.items}>
        {(
          [
            ["Revenu HT", r.net],
            ["Frais de paiement et Billing", r.fees],
            ["IA élèves", r.ai],
            ["Dont direct en supplément", r.voice],
            ["Charges fixes", r.fixed],
            ["Publicité", r.ads],
          ] as const
        ).map(([label, n]) => (
          <div key={label}>
            <span>{label}</span> <b>{eur(n)}</b>
          </div>
        ))}
      </div>
      <div className={s.block}>
        <h3>Contribution mensuelle par formule</h3>
        <div className={s.tiles}>
          {r.offers.map((o, i) => (
            <div key={o.code}>
              <b>{catalogue[o.code].label}</b>
              <strong>{eur(o.unit, false, 6)}</strong>
              <small>
                {eur(o.net)} HT − {eur(o.fee)} de frais − IA
              </small>
              <span>
                {eur(o.lifetime)} sur {scenario.retention[i]} mois
              </span>
            </div>
          ))}
        </div>
        <p>
          Les 39,99 € du semestre sont encaissés en une fois. Le revenu mensuel
          récurrent correspond au montant hors taxe divisé par six. La part fixe
          des frais de paiement s’applique une seule fois.
        </p>
        <p>
          Contribution projetée sur la durée retenue par formule, pondérée par
          la répartition des abonnés <b>{eur(r.lifetime)}</b>. Avec {eur(r.ads)}{" "}
          de publicité, il faut{" "}
          <b>{qty(r.acquisitions)} premières acquisitions attribuées</b> pour
          tenir le coût cible de {eur(scenario.targetCac * 10000)}. Le coût
          d’acquisition n’est pas déduit deux fois.
        </p>
      </div>
      <details className={s.block} open>
        <summary>Comparer plusieurs tailles de public</summary>
        <p>
          La part Premium et la répartition des durées restent fixes. Modifie le
          nombre d’actifs dans chaque ligne.
        </p>
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col">Actifs</th>
              <th scope="col">Premium</th>
              <th scope="col">Gratuits</th>
              <th scope="col">Résultat par mois</th>
              <th scope="col">Écart au seuil</th>
            </tr>
          </thead>
          <tbody>
            {scenario.rows.map((n, i) => {
              const ratio =
                scenario.mode === "independent"
                  ? r.active
                    ? new Fraction(r.paid, r.active).mul(10000).round()
                    : 0
                  : scenario.conversion;
              const row = simulate({
                ...scenario,
                mode: "population",
                active: n,
                conversion: ratio,
              });
              return (
                <tr key={i}>
                  <td>
                    <label>
                      <span>Actifs · ligne {i + 1}</span>
                      <CountInput
                        min={1}
                        max={1000000}
                        value={n}
                        change={(count) => {
                          change({ rows: replace(scenario.rows, i, count) });
                        }}
                      />
                    </label>
                  </td>
                  <td data-label="Premium">{qty(row.paid)}</td>
                  <td data-label="Gratuits">{qty(row.free)}</td>
                  <td data-label="Par mois">
                    <b>{eur(row.result, true)}</b>
                  </td>
                  <td data-label="À trouver">
                    {row.gap === null ? "Inatteignable" : qty(row.gap)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className={s.buttons}>
          <button
            type="button"
            disabled={scenario.rows.length >= 16}
            onClick={() =>
              change({
                rows: [
                  ...scenario.rows,
                  Math.min(1000000, scenario.rows.at(-1)! * 2),
                ],
              })
            }
          >
            Ajouter une ligne
          </button>
          <button
            type="button"
            disabled={scenario.rows.length === 1}
            onClick={() => change({ rows: scenario.rows.slice(0, -1) })}
          >
            Retirer la dernière
          </button>
        </div>
      </details>
      <details className={s.block}>
        <summary>Épuisement complet des quotas</summary>
        <p>
          Projection sur 31 jours. Chaque nouveau compte gratuit utilise ses
          essais uniques de dictée et d’appel. Les autres comptes gratuits les
          ont déjà épuisés. Tous utilisent leurs quotas de formation.
          {tariffs?.trialOpen &&
            " Les nouveaux élèves ont aussi sept jours d’essai Premium. Le direct reste limité à deux minutes au total par compte gratuit."}
        </p>
        <div className={s.fields}>
          <label className={s.field}>
            Nouveaux gratuits du mois (sur {qty(r.free)})
            <CountInput
              min={0}
              max={r.free}
              value={Math.min(scenario.newFree, r.free)}
              change={(newFree) => change({ newFree })}
            />
          </label>
        </div>
        <p>
          {qty(stress.counts.chat)} questions · {qty(stress.counts.analysis)}{" "}
          analyses · {qty(stress.counts.audio)} dictées ·{" "}
          {qty(stress.counts.voice)} minutes de direct.
        </p>
        {stress.total !== null && (
          <p>
            Coût maximal avant plafonds <b>{eur(stress.total)}</b>. Après
            plafonds{" "}
            <b>{stress.after === null ? "À compléter" : eur(stress.after)}</b>.{" "}
            {stress.risk.length
              ? "Risque de coupure sur " + stress.risk.join(", ") + "."
              : ""}
          </p>
        )}
        {!!stress.missing.length && (
          <p className={s.note}>
            À compléter pour chiffrer ce scénario avec les tarifs configurés ·{" "}
            {stress.missing.join(", ")}.
          </p>
        )}
        <p>
          Les plafonds ne sont jamais considérés comme des charges. La
          projection utilise les réservations maximales par requête et par
          minute. Une minute d’appel inclut la transcription des tours, le texte
          et la synthèse vocale. Les tarifs Gateway se vérifient dans Coûts et
          alertes.
        </p>
      </details>
    </>
  );
}

export default function Simulator({
  mix,
  variants = [],
  saveAction,
  tariffs,
}: Props) {
  const [scenario, set] = useState<Scenario>(reference);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const evaluation = scenarioSchema.safeParse(scenario);
  const result = evaluation.success ? simulate(evaluation.data) : null;
  const actual = mix && actualMix(mix);
  function change(patch: Partial<Scenario>) {
    set((current) => ({ ...current, ...patch }));
    setStatus("");
  }
  const basis = (
    label: string,
    key: "vat" | "card" | "billing" | "conversion",
  ) => (
    <Field
      label={label}
      unit="%"
      digits={2}
      value={scenario[key]}
      change={(value) => change({ [key]: value })}
    />
  );
  const cash = (
    label: string,
    key: "paidAi" | "freeAi" | "ads" | "transaction" | "targetCac",
  ) => (
    <Field
      label={label}
      unit="€"
      digits={2}
      value={scenario[key]}
      change={(value) => change({ [key]: value })}
    />
  );
  async function save() {
    if (!saveAction || !evaluation.success || saving || !name.trim()) return;
    setSaving(true);
    setStatus("");
    try {
      await saveAction(name.trim(), evaluation.data);
      setStatus("Variante privée enregistrée.");
      setName("");
    } catch {
      setStatus("Enregistrement impossible. Vérifie le nom et tes droits.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className={s.sim}>
      <div className={s.heading}>
        <span>
          <Calculator size={19} /> Simulation
        </span>
        <p>Aucun effet sur les paiements, les budgets ou les droits élèves.</p>
      </div>
      <div className={s.buttons}>
        <button type="button" onClick={() => change(reference)}>
          Référence 20 / 60 / 20
        </button>
        <button
          type="button"
          onClick={() => change({ ...reference, mix: [10000, 0, 0] })}
        >
          100 % mensuel
        </button>
        <button
          type="button"
          onClick={() => change({ ...reference, conversion: 200 })}
        >
          Faible conversion · 2 %
        </button>
        <button
          type="button"
          onClick={() => change({ ...reference, paidAi: 40, freeAi: 4 })}
        >
          Coûts IA doublés
        </button>
        {actual && (
          <button type="button" onClick={() => change({ mix: actual })}>
            Utiliser ma répartition réelle
          </button>
        )}
      </div>
      {evaluation.success ? (
        <Summary scenario={evaluation.data} />
      ) : (
        <p className={s.note} role="alert">
          {evaluation.error.issues[0]?.code === "custom"
            ? evaluation.error.issues[0].message
            : "Vérifie les montants, pourcentages et durées. Les durées doivent couvrir la période prépayée."}
        </p>
      )}
      <section className={s.block}>
        <h3>Composition des actifs</h3>
        <p>
          Chaque abonné est supposé actif. Les personnes sont comptées à l’unité
          et les seuils arrondis au supérieur.
        </p>
        <div className={s.fields}>
          <label className={s.field}>
            Maintenir
            <select
              value={scenario.mode}
              onChange={(e) =>
                change({
                  mode: e.target.value as Scenario["mode"],
                  active: result?.active ?? scenario.active,
                  paid: result?.paid ?? scenario.paid,
                  free: result?.free ?? scenario.free,
                })
              }
            >
              <option value="population">Le nombre d’actifs</option>
              <option value="paid">Le nombre d’abonnés</option>
              <option value="independent">Deux effectifs libres</option>
            </select>
          </label>
          {scenario.mode === "population" ? (
            <Field
              label="Actifs"
              value={scenario.active}
              change={(active) => change({ active })}
            />
          ) : (
            <Field
              label="Abonnés"
              value={scenario.paid}
              change={(paid) => change({ paid })}
            />
          )}
          {scenario.mode === "independent" ? (
            <Field
              label="Gratuits"
              value={scenario.free}
              change={(free) => change({ free })}
            />
          ) : (
            basis("Part de Premium", "conversion")
          )}
        </div>
        <div className={s.fields}>
          {codes.map((code, i) => (
            <Field
              key={code}
              label={stratum[i]}
              unit="%"
              digits={2}
              value={scenario.mix[i]}
              change={(v) => change({ mix: replace(scenario.mix, i, v) })}
            />
          ))}
        </div>
        <div className={s.meter} aria-hidden="true">
          {evaluation.success &&
            scenario.mix.map((share, i) => (
              <span key={i} style={{ width: share / 100 + "%" }} />
            ))}
        </div>
      </section>
      <details className={s.block}>
        <summary>TVA, paiement et durée de rétention</summary>
        <div className={s.fields}>
          {basis("TVA simulée", "vat")}
          {basis("Carte EEE · part du TTC", "card")}
          {basis("Stripe Billing", "billing")}
          {cash("Par paiement", "transaction")}
          {codes.map((code, i) => (
            <Field
              key={code}
              label={"Durée · " + stratum[i]}
              unit="mois"
              value={scenario.retention[i]}
              change={(value) =>
                change({ retention: replace(scenario.retention, i, value) })
              }
            />
          ))}
        </div>
      </details>
      <section className={s.block}>
        <h3>Coûts IA par élève et par mois</h3>
        <div className={s.fields}>
          {cash("Premium", "paidAi")}
          {cash("Découverte", "freeAi")}
          <label className={s.field}>
            Paco Vocal
            <select
              value={scenario.voice}
              onChange={(e) =>
                change({ voice: e.target.value as Scenario["voice"] })
              }
            >
              <option value="outside">Direct exclu</option>
              <option value="included">Déjà inclus dans l’IA</option>
              <option value="extra">Ajouter le direct</option>
            </select>
          </label>
        </div>
        {scenario.voice === "outside" ? (
          <p className={s.note}>
            <b>Hors Paco Vocal en direct.</b> Ces estimations peuvent
            sous-évaluer les coûts.
          </p>
        ) : scenario.voice === "included" ? (
          <p>Les coûts saisis comprennent les appels, sans ajout.</p>
        ) : (
          (["paidVoice", "freeVoice"] as const).map((group) => {
            const v = scenario[group];
            function update(x: Partial<typeof v>) {
              change({ [group]: { ...v, ...x } });
            }
            return (
              <fieldset key={group}>
                <legend>
                  {group === "paidVoice"
                    ? "Premium · 20 min par mois"
                    : "Découverte · 2 min à vie"}
                </legend>
                <div className={s.fields}>
                  <Field
                    label="Élèves qui appellent"
                    unit="%"
                    digits={2}
                    value={v.rate}
                    change={(rate) => update({ rate })}
                  />
                  <Field
                    label="Secondes par appelant"
                    value={v.seconds}
                    change={(seconds) => update({ seconds })}
                  />
                  <Field
                    label="Minute complète"
                    unit="€"
                    digits={6}
                    value={v.microsPerMinute}
                    change={(microsPerMinute) => update({ microsPerMinute })}
                  />
                </div>
              </fieldset>
            );
          })
        )}
      </section>
      <details className={s.block}>
        <summary>Charges fixes, publicité et coût cible</summary>
        <div className={s.fields}>
          {fixedLabels.map((label, i) => (
            <Field
              key={label}
              label={label}
              digits={2}
              unit="€"
              value={scenario.fixed[i]}
              change={(value) =>
                change({ fixed: replace(scenario.fixed, i, value) })
              }
            />
          ))}
          {cash("Publicité par mois", "ads")}
          {cash("Coût d’acquisition cible", "targetCac")}
        </div>
      </details>
      {evaluation.success && (
        <Details scenario={evaluation.data} change={change} tariffs={tariffs} />
      )}
      <section className={s.block}>
        <h3>
          <Scale size={17} /> Variantes privées
        </h3>
        {!!variants.length && (
          <div className={s.buttons}>
            {variants.map(({ name, scenario }, index) => (
              <button
                type="button"
                key={index}
                onClick={() => change(scenario)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {saveAction ? (
          <div className={s.buttons}>
            <label className={s.field}>
              Nom de la variante
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                placeholder="Ex. Coût vocal réduit"
              />
            </label>
            <button
              type="button"
              disabled={saving || !evaluation.success || !name.trim()}
              onClick={save}
            >
              <Save size={16} /> Enregistrer cette variante
            </button>
          </div>
        ) : (
          <p>Enregistrement indisponible dans cette vue.</p>
        )}
        {status && <p role="status">{status}</p>}
      </section>
    </div>
  );
}
