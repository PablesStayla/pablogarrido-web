import type { ProjectArtVariant } from "@/lib/project-art";

/**
 * Ilustraciones conceptuales de los proyectos destacados. Solo CSS y SVG en
 * línea que heredan la paleta (currentColor y variables), sin animación ni
 * imágenes externas. Son decorativas: el contenedor va con aria-hidden.
 */

function MineralGrains() {
  return (
    <div className="mineral-grains">
      <i />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

function CycloneArt() {
  return (
    <div className="cyclone-art">
      <i />
      <i />
    </div>
  );
}

/** Carta de control: serie de turnos con límites y un punto fuera de control. */
function ControlChart() {
  return (
    <svg className="art-svg" viewBox="0 0 240 140" aria-hidden="true">
      <line className="art-limit" x1="10" y1="30" x2="230" y2="30" />
      <line className="art-limit" x1="10" y1="110" x2="230" y2="110" />
      <line className="art-axis" x1="10" y1="70" x2="230" y2="70" />
      <polyline
        className="art-line"
        points="12,74 34,62 56,80 78,66 100,72 122,58 144,86 166,64 188,22 210,70 228,76"
      />
      <circle className="art-alert" cx="188" cy="22" r="6" />
    </svg>
  );
}

/** Barras de una serie anual con su tendencia. */
function BarsChart() {
  const bars = [46, 58, 52, 70, 64, 82, 76, 94];
  return (
    <svg className="art-svg" viewBox="0 0 240 140" aria-hidden="true">
      <line className="art-axis" x1="12" y1="126" x2="228" y2="126" />
      {bars.map((height, i) => (
        <rect
          key={height}
          className={i === bars.length - 1 ? "art-bar art-bar-strong" : "art-bar"}
          x={20 + i * 26}
          y={126 - height}
          width="16"
          height={height}
        />
      ))}
      <polyline className="art-line art-line-signal" points="28,84 210,30" />
    </svg>
  );
}

/** Nodos conectados: herramientas integradas alrededor de un núcleo. */
function NodesGraph() {
  const nodes: Array<[number, number]> = [
    [40, 34],
    [200, 30],
    [36, 112],
    [204, 108],
    [120, 128],
  ];
  return (
    <svg className="art-svg" viewBox="0 0 240 140" aria-hidden="true">
      {nodes.map(([x, y]) => (
        <line key={`l-${x}-${y}`} className="art-edge" x1="120" y1="70" x2={x} y2={y} />
      ))}
      {nodes.map(([x, y]) => (
        <rect
          key={`n-${x}-${y}`}
          className="art-node"
          x={x - 13}
          y={y - 9}
          width="26"
          height="18"
          rx="3"
        />
      ))}
      <circle className="art-core" cx="120" cy="70" r="16" />
    </svg>
  );
}

/** Franja territorial con faenas marcadas, como en la cartografía SIG. */
function MapArt() {
  return (
    <svg className="art-svg" viewBox="0 0 240 140" aria-hidden="true">
      <path
        className="art-land"
        d="M104 6 C112 26 100 40 110 58 C118 74 104 88 112 104 C118 118 108 128 112 136 L132 136 C128 120 140 108 132 92 C126 78 138 62 130 46 C124 32 134 18 126 6 Z"
      />
      <circle className="art-pin" cx="118" cy="28" r="4" />
      <circle className="art-pin" cx="122" cy="60" r="4" />
      <circle className="art-pin art-pin-signal" cx="116" cy="88" r="5" />
      <circle className="art-pin" cx="124" cy="116" r="4" />
      <line className="art-axis" x1="150" y1="88" x2="210" y2="88" />
      <line className="art-axis" x1="150" y1="60" x2="196" y2="60" />
    </svg>
  );
}

/** Curva de recuperación de flotación de primer orden, R(t) = R∞(1 − e^(−kt)). */
function KineticsCurve() {
  return (
    <svg className="art-svg" viewBox="0 0 240 140" aria-hidden="true">
      <line className="art-axis" x1="16" y1="124" x2="228" y2="124" />
      <line className="art-axis" x1="16" y1="124" x2="16" y2="12" />
      <line className="art-limit" x1="16" y1="30" x2="228" y2="30" />
      <path className="art-line" d="M16 124 C46 64 76 44 120 36 C160 32 196 31 228 30" />
      {[
        [40, 84],
        [70, 54],
        [104, 40],
        [150, 34],
        [200, 31],
      ].map(([x, y]) => (
        <circle key={x} className="art-point" cx={x} cy={y} r="3.5" />
      ))}
    </svg>
  );
}

const ART: Record<ProjectArtVariant, () => React.JSX.Element> = {
  grains: MineralGrains,
  cyclone: CycloneArt,
  control: ControlChart,
  bars: BarsChart,
  nodes: NodesGraph,
  map: MapArt,
  kinetics: KineticsCurve,
};

export function ProjectArtGraphic({ variant }: { variant: ProjectArtVariant }) {
  const Graphic = ART[variant];
  return <Graphic />;
}
