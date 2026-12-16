import { type Profile } from "@/lib/model";
export const stages = {
  beginner: "Je n’ai jamais conduit",
  learning: "Je prends des leçons",
  exam: "Mon examen approche",
  retry: "Je repasse mon permis",
};
export const boxes = { manual: "Boîte manuelle", auto: "Boîte automatique" };
export const fields = {
  name: "Prénom ou pseudo",
  stage: "Où en es-tu ?",
  gearbox: "Type de boîte",
  initialMinutes: "Heures déjà réalisées",
  nextLesson: "Prochaine leçon",
  exam: "Date de l’examen",
};
export type Field = keyof typeof fields;
export function ProfileField({
  field,
  profile: p,
  update,
  choices = false,
}: {
  field: Field;
  profile: Profile;
  update: (p: Profile) => void;
  choices?: boolean;
}) {
  const props = { id: field, "aria-label": fields[field] };
  if (field === "gearbox" || field === "stage") {
    const options = Object.entries(field === "gearbox" ? boxes : stages);
    if (choices)
      return (
        <div className="stack">
          {options.map(([value, text]) => (
            <button
              type="button"
              className="choice"
              key={value}
              aria-pressed={p[field] === value}
              onClick={() => update({ ...p, [field]: value })}
            >
              {text}
            </button>
          ))}
        </div>
      );
    return (
      <label>
        {fields[field]}
        <select
          {...props}
          value={p[field]}
          onChange={(e) => update({ ...p, [field]: e.target.value })}
        >
          <option value="">Je ne sais pas</option>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label>
      {fields[field]}
      {field === "initialMinutes" ? (
        <input
          {...props}
          type="number"
          step="0.25"
          min="0"
          max="10000"
          inputMode="decimal"
          value={p.initialMinutes === null ? "" : p.initialMinutes / 60}
          onChange={(e) =>
            update({
              ...p,
              initialMinutes:
                e.target.value === ""
                  ? null
                  : Math.round(Number(e.target.value) * 60),
            })
          }
        />
      ) : (
        <input
          {...props}
          id={field}
          type={field === "name" ? "text" : "date"}
          maxLength={40}
          value={p[field]}
          onChange={(e) => update({ ...p, [field]: e.target.value })}
        />
      )}
    </label>
  );
}
export function ProfileFields({
  profile,
  update,
}: {
  profile: Profile;
  update: (p: Profile) => void;
}) {
  return (
    <div className="fields">
      {(Object.keys(fields) as Field[])
        .filter(
          (field) => profile.stage !== "beginner" || field !== "initialMinutes",
        )
        .map((field) => (
          <ProfileField key={field} {...{ field, profile, update }} />
        ))}
    </div>
  );
}
