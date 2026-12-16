"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Capabilities, Selection } from "@/lib/studio/tiktok-zernio";

type Info = {
  configured: boolean;
  active: boolean;
  enabled: boolean;
  account: string | null;
  username: string | null;
  consent: {
    id: string;
    day: string;
    username: string;
    settings: Selection;
    sent: boolean;
  } | null;
};
type Preview = {
  url: string;
  ticket: string;
  day: string;
  username: string;
  caption: string;
  info: Capabilities;
  sha256: string;
};
const visibility = {
  PUBLIC_TO_EVERYONE: "Tout le monde",
  MUTUAL_FOLLOW_FRIENDS: "Amis réciproques",
  FOLLOWER_OF_CREATOR: "Abonnés",
  SELF_ONLY: "Moi uniquement",
};
const api = "/api/studio-paco/tiktok";
function day(value: string) {
  return (
    new Date(value + "T12:00Z").toLocaleDateString("fr-FR", {
      dateStyle: "full",
      timeZone: "Europe/Paris",
    }) + " à 18 h (Paris)"
  );
}
async function request<T>(url: string, body?: object): Promise<T> {
  const res = await fetch(
    url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const value = await res.json();
  if (!res.ok) throw new Error(value.error || "Opération TikTok refusée.");
  return value;
}

function Consent({
  preview,
  approve,
}: {
  preview: Preview;
  approve: (settings: object) => void;
}) {
  const { info } = preview;
  const [viewed, mark] = useState(false);
  const [broken, setBroken] = useState(false);
  const [s, set] = useState({
    caption: preview.caption,
    privacy: "",
    comments: false,
    duet: false,
    stitch: false,
    commercial: false,
    own: false,
    partner: false,
    ai: "",
    music: false,
    original: false,
    consent: false,
  });
  function change(data: Partial<typeof s>) {
    set({ ...s, consent: false, ...data });
  }
  const allowed = info.postingLimits.interactionSettings;
  const types = info.commercialContentTypes.map((t) => t.value);
  const commercialOk = s.commercial
    ? s.own || s.partner
    : types.includes("none");
  const partnerOk = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS"].includes(
    s.privacy,
  );
  const ready =
    !!s.caption.trim() &&
    s.caption.length <= 2200 &&
    s.privacy &&
    (!s.partner || partnerOk) &&
    commercialOk &&
    s.ai &&
    s.original &&
    s.music &&
    viewed &&
    !broken;
  return (
    <div className="stack">
      <strong>
        {info.creator.nickname} · @{preview.username}
      </strong>
      <p>{day(preview.day)}</p>
      <video
        src={preview.url}
        controls
        playsInline
        preload="metadata"
        aria-label="Export final TikTok"
        style={{
          maxHeight: "54vh",
          width: "100%",
          background: "var(--navy)",
          borderRadius: 12,
        }}
        onEnded={() => mark(true)}
        onError={() => setBroken(true)}
      />
      {broken ? (
        <p role="alert">Lecture impossible. Recharge l’aperçu.</p>
      ) : (
        !viewed && (
          <p className="muted">
            Regarde cette version en entier avant de donner ton accord.
          </p>
        )
      )}
      <small>SHA-256 · {preview.sha256}</small>
      <label>
        Légende TikTok
        <textarea
          maxLength={2200}
          value={s.caption}
          onChange={(e) => change({ caption: e.target.value })}
        />
      </label>
      <label>
        Visibilité
        <select
          value={s.privacy}
          onChange={(e) => change({ privacy: e.target.value })}
        >
          <option value="">Choisir la visibilité</option>
          {info.privacyLevels.map((p) => (
            <option
              key={p.value}
              value={p.value}
              disabled={
                s.partner &&
                !["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS"].includes(
                  p.value,
                )
              }
            >
              {visibility[p.value]}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Interactions autorisées par le créateur</legend>
        {(
          [
            ["comments", "Commentaires", allowed.allow_comment],
            ["duet", "Duo", allowed.allow_duet],
            ["stitch", "Collage", allowed.allow_stitch],
          ] as const
        ).map(([field, label, option]) => (
          <label key={field} className={option.enabled ? "" : "muted"}>
            <input
              type="checkbox"
              checked={s[field]}
              disabled={!option.enabled}
              onChange={(e) => change({ [field]: e.target.checked })}
            />
            {label}
            {!option.enabled && " indisponible"}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Transparence commerciale</legend>
        <label>
          <input
            type="checkbox"
            checked={s.commercial}
            onChange={(e) =>
              change({
                commercial: e.target.checked,
                own: false,
                partner: false,
                music: false,
              })
            }
          />
          Cette vidéo promeut une marque, un produit ou un service
        </label>
        {s.commercial && (
          <>
            <label>
              <input
                type="checkbox"
                checked={s.own}
                disabled={!types.includes("brand_organic")}
                onChange={(e) => change({ own: e.target.checked })}
              />
              Ma marque (Mon Mono)
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.partner}
                disabled={
                  !types.includes("brand_content") ||
                  (!!s.privacy && !partnerOk)
                }
                onChange={(e) =>
                  change({ partner: e.target.checked, music: false })
                }
              />
              Partenariat avec un tiers
            </label>
            <p className="muted">
              Un partenariat exige une visibilité publique ou réservée aux amis
              réciproques.
            </p>
            {commercialOk ? (
              <p>
                La vidéo portera la mention «{" "}
                {s.partner ? "Partenariat rémunéré" : "Contenu promotionnel"} ».
              </p>
            ) : (
              <p>
                Indique au moins une marque concernée. Si une option nécessaire
                est indisponible, renonce à cet envoi.
              </p>
            )}
          </>
        )}
      </fieldset>
      <label>
        Contenu créé ou modifié avec l’IA, voix comprise
        <select value={s.ai} onChange={(e) => change({ ai: e.target.value })}>
          <option value="">Choisir</option>
          <option value="yes">Oui, déclarer l’utilisation de l’IA</option>
          <option value="no">Non</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={s.original}
          onChange={(e) => change({ original: e.target.checked })}
        />
        Je confirme les droits sur cet original sans logo, lien ou filigrane
        promotionnel ajouté.
      </label>
      <label>
        <input
          type="checkbox"
          checked={s.music}
          onChange={(e) => change({ music: e.target.checked })}
        />
        <span>
          En publiant, j’accepte{" "}
          {s.partner && (
            <>
              <a
                href="https://www.tiktok.com/legal/page/global/bc-policy/en"
                target="_blank"
                rel="noreferrer"
              >
                la politique TikTok sur les contenus de marque
              </a>{" "}
              et{" "}
            </>
          )}
          <a
            target="_blank"
            rel="noreferrer"
            href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
          >
            la confirmation d’utilisation de la musique de TikTok
          </a>
          .
        </span>
      </label>
      <label>
        <input
          type="checkbox"
          disabled={!ready}
          checked={s.consent}
          onChange={(e) => change({ consent: e.target.checked })}
        />
        J’ai visionné cette vidéo et j’autorise expressément sa publication via
        Zernio sur @{preview.username} le {day(preview.day)} avec ces réglages.
      </label>
      <small>
        Le traitement peut durer plusieurs minutes avant que la vidéo apparaisse
        sur le profil.
      </small>
      <button
        type="button"
        className="primary"
        disabled={!ready || !s.consent}
        onClick={() => approve({ ...s, ai: s.ai === "yes", preview: viewed })}
      >
        Confirmer pour cette vidéo
      </button>
    </div>
  );
}

function Panel({ versionId }: { versionId?: string }) {
  const status = useSearchParams().get("tiktok");
  const [data, setData] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const query =
    api + (versionId ? "?version=" + encodeURIComponent(versionId) : "");
  useEffect(() => {
    let active = true;
    request<Info>(query)
      .then((v) => {
        if (active) setData(v);
      })
      .catch(() => {
        if (active)
          setError(
            "TikTok indisponible. Les trois autres réseaux restent indépendants.",
          );
      });
    return () => {
      active = false;
    };
  }, [query]);
  async function act(action: string, params: object = {}) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Preview>(api, { action, ...params });
      if (action === "connect") {
        window.location.assign(result.url);
        return;
      }
      if (action === "preview") setPreview(result);
      else {
        setPreview(null);
        setData(await request<Info>(query));
      }
    } catch (e) {
      setError(
        e instanceof Error &&
          !(e instanceof SyntaxError) &&
          !(e instanceof TypeError)
          ? e.message
          : "Connexion TikTok interrompue. Vérifie le statut avant de réessayer.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card stack">
      <h2>TikTok · Option via Zernio</h2>
      {!versionId && data && status && (
        <p role="status">
          {status === "connected" && data.account
            ? "Compte TikTok lié. Vérifie les réglages de diffusion ci-dessous."
            : "Échec de la connexion. Vérifie le compte, le profil et les droits de publication."}
        </p>
      )}
      {data ? (
        <fieldset className="stack" disabled={busy}>
          <p>
            {data.account ? "@" + data.username : "Aucun compte vérifié"} ·{" "}
            {data.active && data.enabled
              ? "Option active, sous réserve de Make et de ton accord"
              : "Envoi désactivé"}
          </p>
          {!data.configured && (
            <p className="muted">
              Connexion disponible en production avec une clé et un profil
              Zernio dédiés à Mon Mono.
            </p>
          )}
          {!versionId ? (
            <>
              <p>
                Cette option nécessite un accord par vidéo. Laisse TikTok sur «
                off » dans Make jusqu’à la fin des vérifications.
              </p>
              {data.account && (
                <button
                  type="button"
                  onClick={() =>
                    act("toggle", {
                      enabled: !data.enabled,
                      account: data.account,
                    })
                  }
                >
                  {data.enabled
                    ? "Désactiver et retirer les accords"
                    : "Activer l’option dans Studio"}
                </button>
              )}
              {data.configured && (
                <>
                  <label>
                    Pseudo TikTok de Mon Mono
                    <input
                      value={username}
                      maxLength={25}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </label>
                  <small>
                    Vérifie les conditions et le tarif de ton compte Zernio
                    avant connexion. Une reconnexion retire les accords
                    précédents.
                  </small>
                  <button
                    type="button"
                    disabled={!username.trim()}
                    onClick={() => act("connect", { username })}
                  >
                    Connecter TikTok
                  </button>
                </>
              )}
            </>
          ) : data.consent ? (
            <>
              <strong>
                Accord enregistré pour @{data.consent.username} le{" "}
                {day(data.consent.day)}
              </strong>
              <p>{data.consent.settings.caption}</p>
              <p>{visibility[data.consent.settings.privacy]}</p>
              {!data.consent.sent && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => act("withdraw", { id: data.consent!.id })}
                >
                  Retirer cet accord
                </button>
              )}
            </>
          ) : data.account ? (
            <>
              <p className="muted">
                Choisis un import original approuvé et planifié. Les vidéos
                générées avec la signature Mon Mono sont exclues de TikTok.
              </p>
              {preview ? (
                <Consent
                  preview={preview}
                  approve={(options) =>
                    act("consent", {
                      options,
                      versionId,
                      ticket: preview.ticket,
                    })
                  }
                />
              ) : (
                <button
                  type="button"
                  onClick={() => act("preview", { versionId })}
                >
                  Revoir la vidéo pour TikTok
                </button>
              )}
            </>
          ) : (
            <p>
              Pour ajouter cette destination, connecte le compte dans les
              réglages.
            </p>
          )}
        </fieldset>
      ) : (
        !error && <p role="status">Vérification du compte…</p>
      )}
      {busy && <p role="status">Vérification en cours…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export default function Tiktok({ versionId }: { versionId?: string }) {
  return <Panel key={versionId || "settings"} versionId={versionId} />;
}
