import { useEffect, useState } from "react";
import type { replyUsage } from "@/lib/ai/reply-usage";
import { controlRequest } from "./Gateway";
import { Pager, Unavailable, type Session } from "./learner-ui";
import { date, money, unit } from "./Overview";
import s from "./panel.module.css";
import a from "./learners.module.css";

type Usage = Awaited<ReturnType<typeof replyUsage>>;
type Props = { session: Session; from: string; to: string };
const pageSize = 10;

function Rows({ session: { userId, expired }, from, to }: Props) {
  const [report, setReport] = useState<Usage>();
  const [error, setError] = useState(false);
  const [stamp, retry] = useState(0);
  const [page, move] = useState(1);
  const [search, setSearch] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    controlRequest<Usage>(
      { userId, expired },
      { action: "usage", dates: { from, to } },
      signal,
    )
      .then((value) => {
        if (!signal.aborted) setReport(value);
      })
      .catch(() => {
        if (!signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [from, to, stamp, userId, expired]);

  if (!report)
    return (
      <Unavailable
        error={error ? "Relevé des vocaux indisponible." : undefined}
        retry={() => {
          setError(false);
          retry((n) => n + 1);
        }}
      />
    );
  const rows = report.students.filter(
    (r) =>
      (r.offered ||
        r.listened ||
        r.success ||
        r.fallback ||
        r.replays ||
        r.voiceReply.attempts) &&
      r.account.includes(search.trim().toUpperCase()),
  );
  return (
    <>
      <p className={s.note}>
        Du {date(report.from)} au {date(report.to, true)} exclu, toutes offres
        et tous canaux confondus. Chaque événement est rattaché à sa propre
        date. Les demandes d’écoute et de réécoute comptent les accès au
        serveur. La lecture complète et les réécoutes en mémoire ne sont pas
        mesurées.
      </p>
      <label className={s.form}>
        Rechercher une référence dans les vocaux
        <input
          type="search"
          autoComplete="off"
          maxLength={19}
          value={search}
          onChange={(e) => {
            move(1);
            setSearch(e.target.value);
          }}
        />
      </label>
      {!rows.length && <p role="status">Aucun vocal pour cette sélection.</p>}
      {rows.slice((page - 1) * pageSize, page * pageSize).map((row) => {
        const cost = row.voiceReply;
        return (
          <article key={row.account} className={a.function}>
            <strong>{row.account}</strong>
            <p>
              Propositions {unit(row.offered)} · Premières demandes{" "}
              {unit(row.listened)} · Réécoutes servies {unit(row.replays)}
            </p>
            <p>
              Synthèses réussies {unit(row.success)}
              {!!row.flashSuccess &&
                ` dont ${unit(row.flashSuccess)} sous Flash`}{" "}
              · Caractères connus {unit(row.characters)}
              {!!row.unknownCharacters &&
                ` (${unit(row.unknownCharacters)} sans longueur connue)`}{" "}
              · Échecs {unit(row.fallback)}
            </p>
            <p>
              Coût constaté {money(cost.actual, true)} · Estimation sans
              confirmation {money(cost.estimated, true)} · Provision initiale{" "}
              {money(cost.provision, true)} · Reste provisionné{" "}
              {money(cost.pending, true)}
            </p>
            {!!cost.missing && (
              <p className={s.warning}>
                Coûts incomplets pour {unit(cost.missing)} tentative(s).
              </p>
            )}
          </article>
        );
      })}
      <Pager
        page={page}
        pageSize={pageSize}
        total={rows.length}
        move={move}
        title="Pages des vocaux"
      />
    </>
  );
}

export function ReplyUsage(props: Props) {
  const [open, toggle] = useState(false);
  return (
    <details
      className={s.block + " " + a.reconcile}
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>Vocaux du fil par élève</summary>
      {open && <Rows {...props} />}
    </details>
  );
}
