import { useId } from "react";

/** Bajo este tamaño «PG» se apretaría: se dibuja solo la «P», como el favicon. */
const COMPACT_MAX_SIZE = 28;

const LETTER_STROKE = "#f8f9fb";
/** Rojo corbata aclarado para que el punto se distinga sobre el azul. */
const SIGNAL_DOT = "#f06a6e";

function Monogram() {
  return (
    <>
      {/* «P»: asta y panza. */}
      <path d="M10.5 16.5 V31.5 M10.5 16.5 h4 a4 4 0 0 1 0 8 h-4" />
      {/* «G»: arco abierto arriba a la derecha y barra hacia dentro. */}
      <path d="M34.8 18.7 A7.5 7.5 0 1 0 37 24 H31.5" />
      {/* Sobre la línea media, para no quedar bajo el punto verde de «en línea». */}
      <circle cx="41.4" cy="27.6" r="1.9" fill={SIGNAL_DOT} stroke="none" />
    </>
  );
}

function CompactMonogram() {
  return (
    <>
      <path d="M19 15 V33 M19 15 h5 a5 5 0 0 1 0 10 h-5" />
      <circle cx="32.5" cy="31.5" r="2.6" fill={SIGNAL_DOT} stroke="none" />
    </>
  );
}

/** Trazos del monograma: «PG» completo o «P•» compacto, con grosor acorde. */
function MonogramStrokes({ compact }: { compact: boolean }) {
  return (
    <g
      fill="none"
      stroke={LETTER_STROKE}
      strokeWidth={compact ? 3.4 : 2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {compact ? <CompactMonogram /> : <Monogram />}
    </g>
  );
}

/**
 * Avatar del asistente: monograma «PG» con el punto rojo del favicon sobre
 * círculo degradado tinta→azul (paleta «Traje»).
 *
 * Las letras son trazos vectoriales, no nodos de texto: así el FAB conserva su
 * nombre accesible íntegro (WCAG 2.5.3 / axe label-content-name-mismatch) y no
 * depende de que cargue la fuente. El degradado usa un id único por instancia
 * (url(#…) nunca colisiona). A 28 px o menos se reduce a «P•» para seguir
 * legible (burbuja de 22 px). Decorativo: lo acompañan siempre un título o el
 * aria-label del control padre, por lo que se oculta al árbol de accesibilidad.
 */
export function AssistantAvatar({
  size = 36,
  active = false,
}: {
  size?: number;
  /** true cuando el asistente "está en línea" (cabeceras, FAB). */
  active?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = `pegm-assistant-avatar-${uid || "0"}`;
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f1a2e" />
          <stop offset="1" stopColor="#2756b8" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill={`url(#${id})`} />
      <circle
        cx="24"
        cy="24"
        r="22"
        fill="none"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1.5"
      />
      <MonogramStrokes compact={size <= COMPACT_MAX_SIZE} />
      {active ? (
        <circle cx="38.5" cy="38.5" r="6.5" fill="#10b981" stroke="#f8f9fb" strokeWidth="2.5" />
      ) : null}
    </svg>
  );
}
