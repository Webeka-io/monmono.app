import styles from "./road.module.css";

type Point = { x: number; y: number };

function center(element: Element, bounds: DOMRect): Point {
  const box = element.getBoundingClientRect();
  return {
    x: box.left + box.width / 2 - bounds.left,
    y: box.top + box.height / 2 - bounds.top,
  };
}

// Chaque borne est à l'intérieur du virage. Sa distance à la chaussée
// est définie par la mise en page, indépendamment de la hauteur du texte.
function measure(road: HTMLElement, path: SVGPathElement) {
  const bounds = road.getBoundingClientRect();
  const line = road.querySelector("[data-start]")!;
  const start = center(line, bounds);
  const end = center(road.querySelector("[data-finish]")!, bounds);
  const bends = Array.from(road.querySelectorAll("[data-bend]"), (marker) =>
    center(marker, bounds),
  );

  // Prolonger la chaussée sous les panneaux, au-delà des deux lignes.
  const apron = line.getBoundingClientRect().width * 0.35;
  // Tangentes verticales communes aux deux courbes de chaque borne.
  let previous = start;
  let d = `M${start.x} ${start.y - apron}V${start.y}`;
  for (const point of [...bends, end]) {
    const handle = (point.y - previous.y) * 0.47;
    d += ` C${previous.x} ${previous.y + handle} ${point.x} ${point.y - handle} ${point.x} ${point.y}`;
    previous = point;
  }
  path.setAttribute("d", d + `V${end.y + apron}`);
  return { start, end, apron, length: path.getTotalLength() };
}

// Interpoler la hauteur maintient la voiture à l’écran, même en paysage.
// Le tracé descend toujours, donc chaque hauteur correspond à un seul point.
function distanceAt(
  path: SVGPathElement,
  geometry: ReturnType<typeof measure>,
  fraction: number,
) {
  const { start, end, apron, length } = geometry;
  if (fraction === 0) return apron;
  if (fraction === 1) return length - apron;
  const y = start.y + (end.y - start.y) * fraction;
  let low = apron;
  let high = length - apron;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (path.getPointAtLength(mid).y < y) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

function confetti(road: HTMLElement) {
  const layer = document.createElement("div");
  layer.className = styles.confetti;
  layer.dataset.confetti = "";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 82; i++) {
    const bit = document.createElement("i");
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.setProperty("--drift", `${Math.random() * 160 - 80}px`);
    bit.style.animationDelay = `${Math.random() * 330}ms`;
    bit.style.animationDuration = `${1100 + Math.random() * 450}ms`;
    layer.append(bit);
  }
  road.append(layer);
  return layer;
}

export function connectRoad(road: HTMLElement) {
  const car = road.querySelector<SVGSVGElement>("[data-car]")!;
  const path = road.querySelector<SVGPathElement>("[data-track]")!;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let geometry = measure(road, path);
  let frame = 0;
  let lastScroll = window.scrollY;
  let celebrated = false;
  let timer: number | undefined;
  let particles: HTMLElement | null = null;

  function stopConfetti() {
    window.clearTimeout(timer);
    particles?.remove();
    particles = null;
  }

  function position() {
    frame = 0;
    const matrix = path.getScreenCTM();
    if (!matrix) return;
    const bounds = road.getBoundingClientRect();
    const available =
      document.documentElement.scrollHeight - window.innerHeight;
    const scroll = Math.max(0, window.scrollY);
    const atFinish = available > 0 && scroll >= available - 0.5;
    const fraction =
      motion.matches || available <= 0 ? 0 : atFinish ? 1 : scroll / available;
    const distance = distanceAt(path, geometry, fraction);
    const at = (d: number) => path.getPointAtLength(d).matrixTransform(matrix);
    const point = at(distance);
    const a = at(distance - 1);
    const b = at(distance + 1);
    const angle = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    car.style.transform = `translate3d(${point.x - bounds.left}px, ${point.y - bounds.top}px, 0) translate(-50%, -50%) rotate(${angle}rad)`;
    if (fraction === 1 && scroll > lastScroll && !celebrated) {
      celebrated = true;
      particles = confetti(road);
      timer = window.setTimeout(stopConfetti, 1900);
    }
    lastScroll = scroll;
  }

  function schedule() {
    if (!frame && !motion.matches) frame = requestAnimationFrame(position);
  }

  function refresh() {
    if (motion.matches) stopConfetti();
    cancelAnimationFrame(frame);
    geometry = measure(road, path);
    position();
  }

  position();
  const observer = new ResizeObserver(refresh);
  observer.observe(road);
  road.querySelectorAll("[data-stage]").forEach((row) => observer.observe(row));
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", refresh);
  motion.addEventListener("change", refresh);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", refresh);
    motion.removeEventListener("change", refresh);
    stopConfetti();
  };
}
