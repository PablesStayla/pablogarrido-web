import { useId } from "react";

/**
 * Avatar del asistente: burbuja de chat vectorial sobre círculo degradado
 * tinta→nogal. Sin nodos de texto (el FAB conserva su nombre accesible
 * íntegro, WCAG 2.5.3 / axe label-content-name-mismatch) y con degradado de
 * id único por instancia (url(#…) nunca colisiona al saltar la burbuja del
 * stream). Seguro a cualquier tamaño (FAB 56px, burbuja 22px).
 * Puro SVG inline; decorativo: lo acompañan siempre un título o el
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
          <stop offset="0" stopColor="#1c1c1e" />
          <stop offset="1" stopColor="#3d2c1a" />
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
      {/* Burbuja de chat: contorno de trazo + tres puntos (ningún glifo de fuente). */}
      <path
        fill="none"
        stroke="#fafaf8"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.4 12 h17.2 a5.6 5.6 0 0 1 5.6 5.6 v6.8 a5.6 5.6 0 0 1 -5.6 5.6 H26.2 l-6.4 6.2 v-6.2 H15.4 a5.6 5.6 0 0 1 -5.6 -5.6 V17.6 A5.6 5.6 0 0 1 15.4 12 Z"
      />
      <circle cx="18.6" cy="21" r="1.55" fill="#fafaf8" />
      <circle cx="24" cy="21" r="1.55" fill="#fafaf8" />
      <circle cx="29.4" cy="21" r="1.55" fill="#fafaf8" />
      {active ? (
        <circle cx="38.5" cy="38.5" r="6.5" fill="#10b981" stroke="#f5f4f0" strokeWidth="2.5" />
      ) : null}
    </svg>
  );
}
