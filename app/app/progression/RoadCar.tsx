import { useId } from "react";
import styles from "./road.module.css";

// La face avant est orientée vers le bas dans le repère du tracé.
export function RoadCar() {
  const paint = useId();
  const glass = useId();
  return (
    <svg
      className={styles.car}
      viewBox="0 0 80 136"
      aria-hidden="true"
      data-car=""
    >
      <defs>
        <linearGradient id={paint}>
          <stop stopColor="#c9410a" />
          <stop offset=".12" stopColor="#ff7225" />
          <stop offset=".26" stopColor="#ffa53b" />
          <stop offset=".55" stopColor="#ff771a" />
          <stop offset=".88" stopColor="#ff5911" />
          <stop offset="1" stopColor="#c33300" />
        </linearGradient>
        <linearGradient id={glass} x2="0.5" y2="1">
          <stop stopColor="#071337" />
          <stop offset=".65" stopColor="#204169" />
          <stop offset="1" stopColor="#4683a3" />
        </linearGradient>
      </defs>
      <g fill="#040b20">
        <rect x="6" y="17" width="68" height="23" rx="4" />
        <rect x="6" y="94" width="68" height="24" rx="4" />
      </g>
      <path
        fill={`url(#${paint})`}
        stroke="#ffae4e"
        strokeWidth="1.5"
        d="M10 15Q11 3 23 3Q40 0 57 3Q69 3 70 15L72 99Q74 125 64 130Q40 138 16 130Q6 125 8 99Z"
      />
      <path fill="#992912" d="M12 12Q40 5 68 12L66 8Q40 0 14 8Z" />
      <path
        fill="#ff372d"
        stroke="#8e2313"
        strokeWidth="1.4"
        d="M11 17Q10 6 24 6L23 11L13 18ZM69 17Q70 6 56 6L57 11L67 18Z"
      />
      <path
        fill={`url(#${glass})`}
        stroke="#091436"
        strokeWidth="2"
        d="M16 19Q40 13 64 19L57 35Q40 31 23 35ZM13 27L20 42V73L13 88ZM67 27L60 42V73L67 88ZM21 78Q40 84 59 78L66 99Q40 109 14 99Z"
      />
      <path
        fill="#a2edff"
        opacity=".53"
        d="M26 81L37 82L23 101L16 98ZM50 81L53 81L36 103H32ZM20 19L27 18L34 32L27 33Z"
      />
      <path
        fill="#ffecbd"
        opacity=".6"
        d="M22 69V43Q22 36 32 37H54L30 40Q25 41 25 48Z"
      />
      <path
        fill="none"
        stroke="#101c37"
        strokeWidth="4"
        d="M13 57H21M59 57H67"
      />
      <path
        fill="#ff7622"
        stroke="#8e3016"
        strokeWidth="1.5"
        d="M12 86Q0 81 1 92L11 94ZM68 86Q80 81 79 92L69 94Z"
      />
      <path fill="#bc370b" d="M16 104L24 118L19 105ZM64 104L56 118L61 105Z" />
      <path
        fill="#fffadc"
        stroke="#ffd779"
        strokeWidth="2"
        d="M12 112Q10 125 25 125Q23 119 12 112ZM68 112Q70 125 55 125Q57 119 68 112Z"
      />
      <path fill="#101c37" d="M26 125Q40 128 54 125L51 130Q40 132 29 130Z" />
    </svg>
  );
}
