/**
 * Avatar del asistente: monograma vectorial propio (sin bitmaps ni glifos
 * de fuente). Círculo con degradado tinta→acento y las iniciales del dueño
 * del sitio dibujadas como trazos (P geométrica y G como arco abierto con
 * barra), así el renderizado es idéntico en todas las plataformas.
 * Puro SVG inline; decorativo: lo acompañan siempre un título o un
 * aria-label del control padre, por lo que se oculta al árbol de
 * accesibilidad.
 */
export function AssistantAvatar({
  size = 36,
  active = false,
}: {
  size?: number;
  /** true cuando el asistente "está en línea" (cabeceras, FAB). */
  active?: boolean;
}) {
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
        <linearGradient id="pegm-assistant-avatar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c1c1e" />
          <stop offset="1" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill="url(#pegm-assistant-avatar)" />
      <circle
        cx="24"
        cy="24"
        r="22"
        fill="none"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.5"
      />
      <g
        fill="none"
        stroke="#fafaf8"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* P geométrica: asta vertical y panza semicircular abierta a la izquierda */}
        <path d="M13.2 15.6 V32.4 M13.2 15.6 H19.6 A5.4 5.4 0 0 1 19.6 26.4 H13.2" />
        {/* G: arco de ~256° abierto a la derecha + barra horizontal */}
        <path d="M36.62 19.54 A4.9 4.9 0 1 0 36.62 27.26 M36.3 23.4 H30.4" />
      </g>
      {active ? (
        <circle cx="38.5" cy="38.5" r="6.5" fill="#10b981" stroke="#f5f4f0" strokeWidth="2.5" />
      ) : null}
    </svg>
  );
}
