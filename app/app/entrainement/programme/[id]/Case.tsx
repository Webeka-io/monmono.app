"use client";
import { useEffect, useRef, useState } from "react";
import { Interactive } from "@/components/Interactive";
import { ActivityVideo } from "@/components/ActivityVideo";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Profile } from "@/lib/model";
import type { correction, questionForStudent } from "@/lib/v2/programme-cases";
import { useAction } from "../useAction";
import { Sources } from "../Sources";
import styles from "../programme.module.css";

type Correction = ReturnType<typeof correction>;

export function Case({
  item,
  gearbox,
  version,
  other,
}: {
  item: ReturnType<typeof questionForStudent>;
  gearbox: Profile["gearbox"];
  version: string;
  other: string | null;
}) {
  const { pending, submit, error } = useAction();
  const [choice, choose] = useState<number | null>(null);
  const [result, setResult] = useState<Correction | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const correctionTitle = useRef<HTMLHeadingElement>(null);
  const retry = useRef(false);
  useEffect(() => {
    if (result) correctionTitle.current?.focus();
    else if (retry.current) title.current?.focus();
  }, [result]);
  async function answer() {
    if (choice === null) return;
    const value = await submit<Correction>({
      action: "answer",
      itemId: item.exerciceId,
      version,
      gearbox,
      choice,
    });
    if (value) setResult(value);
  }
  return (
    <div className="stack">
      {(item.exerciceId !== "mm-c1-6-s2" || gearbox !== "manual") && (
        <Interactive id={item.exerciceId} corrected={!!result} />
      )}
      <h3 ref={title} tabIndex={-1} id="question">
        {item.question}
      </h3>
      {!result ? (
        <div className="stack" role="group" aria-labelledby="question">
          {item.choix.map((option, i) => (
            <button
              className="choice"
              key={option}
              disabled={pending}
              aria-pressed={choice === i}
              onClick={() => choose(i)}
            >
              <span className="pill" aria-hidden>
                {String.fromCharCode(65 + i)}
              </span>
              {option}
            </button>
          ))}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary"
            disabled={choice === null || pending}
            onClick={answer}
          >
            {pending ? "Enregistrement…" : "Vérifier ma réponse"}
          </button>
        </div>
      ) : (
        <>
          <div className={"result" + (result.correct ? "" : " missed")}>
            <Image
              src={
                "/monmono/paco-" +
                (result.correct ? "complice" : "volant") +
                ".webp"
              }
              alt=""
              width={100}
              height={118}
              unoptimized
            />
            <div>
              <h3 ref={correctionTitle} tabIndex={-1} className={styles.result}>
                {result.correct ? "Bonne réponse !" : "À revoir"}
              </h3>
              {!result.correct && choice !== null && (
                <p>Tu as choisi « {item.choix[choice]} ».</p>
              )}
              <p>
                <b>{result.expected}</b>
              </p>
            </div>
          </div>
          <p>{result.explanation}</p>
          <p>
            <b>Le piège</b> · {result.trap}
          </p>
          <div className="quote">
            <b>À demander à ton moniteur</b>« {result.teacher} »
          </div>
          <div>
            <h3>En leçon</h3>
            <p>{result.practice}</p>
          </div>
          <div>
            <h3>Après la leçon</h3>
            <p>{result.reflect}</p>
          </div>
          <Sources urls={result.sources} />
          <ActivityVideo kind="situation" id={item.exerciceId} />
          {other && (
            <Link className="primary" href={other}>
              Essayer l’autre situation <ArrowRight size={19} aria-hidden />
            </Link>
          )}
          <button
            className="link"
            onClick={() => {
              retry.current = true;
              choose(null);
              setResult(null);
            }}
          >
            Refaire cette situation
          </button>
        </>
      )}
    </div>
  );
}
