"use client";

import { useState } from "react";
import { Phone } from "lucide-react";
import { useStudent } from "@/components/Student";
import type { Draft } from "@/lib/coach";
import type { Target } from "@/lib/vocal/types";

export type CallProps = {
  target?: Target;
  draft?: Draft;
  onText?: (text?: string) => void;
};

type Props = CallProps & {
  label?: string;
  className?: string;
  onOpen?: () => void;
};

export function CallButton(props: Props) {
  const { userId, voiceEnabled } = useStudent();
  return voiceEnabled ? <Launcher key={userId} {...props} /> : null;
}

function Launcher({
  label = "Appeler Paco",
  className = "secondary",
  onOpen,
  ...props
}: Props) {
  const [Call, show] = useState<typeof import("./Call").default>();
  const [pending, wait] = useState(false);
  const [failed, warn] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-expanded={!!Call}
        aria-busy={pending}
        disabled={pending}
        onClick={async () => {
          onOpen?.();
          wait(true);
          warn(false);
          try {
            const loaded = await import("./Call");
            show(() => loaded.default);
          } catch {
            warn(true);
          } finally {
            wait(false);
          }
        }}
      >
        <Phone size={18} aria-hidden /> {pending ? "Ouverture…" : label}
      </button>
      {failed && (
        <span role="alert">
          Appel indisponible. Tu peux continuer à l’écrit.
        </span>
      )}
      {Call && <Call {...props} close={() => show(undefined)} />}
    </>
  );
}
