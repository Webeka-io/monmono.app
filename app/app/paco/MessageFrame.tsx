import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./chat.module.css";

export function Avatar() {
  return (
    <span className={styles.avatar} aria-hidden="true">
      <Image
        src="/monmono/paco-conseil.webp"
        unoptimized
        width={168}
        height={112}
        alt=""
      />
    </span>
  );
}

// Shared presentation only. The public example has no account, player or chat client.
export function MessageFrame({
  role,
  label,
  children,
  action,
}: {
  role: "user" | "assistant";
  label?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const mine = role === "user";
  return (
    <div className={styles.line} data-message={role}>
      {!mine && <Avatar />}
      <div className={styles.bubble}>
        {label ? (
          <strong>{label}</strong>
        ) : (
          <span className="tw:sr-only">{mine ? "Toi" : "Paco"}</span>
        )}
        {children}
      </div>
      {action}
    </div>
  );
}
