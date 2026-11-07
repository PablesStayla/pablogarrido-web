/**
 * Avatar del asistente: monograma vectorial propio (sin bitmaps).
 * Círculo con degradado tinta→acento y las iniciales del dueño del sitio.
 * Puro SVG inline; decorativo: lo acompañan siempre un título o un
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
      <text
        x="24"
        y="30"
        textAnchor="middle"
        fontFamily="Fraunces, Georgia, serif"
        fontWeight="600"
        fontSize="17"
        fill="#fafaf8"
        letterSpacing="0.5"
      >
        PG
      </text>
      {active ? (
        <circle cx="38.5" cy="38.5" r="6.5" fill="#10b981" stroke="#f5f4f0" strokeWidth="2.5" />
      ) : null}
    </svg>
  );
}
