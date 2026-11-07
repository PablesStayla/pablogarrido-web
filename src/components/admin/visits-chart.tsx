/**
 * Gráfico SVG de la evolución diaria de visitas (páginas vistas y visitantes
 * únicos). Servidor: sin JS de cliente; el detalle exacto vive en la tabla
 * desplegable del panel (equivalente accesible de cada punto).
 */

type DailyPoint = { label: string; views: number; visitors: number };

const WIDTH = 760;
const HEIGHT = 212;
const PAD = { left: 36, right: 8, top: 14, bottom: 28 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

/** Redondea el máximo al siguiente entero "bonito" (1/2/4/5/10 × 10^n). */
function niceCeil(value: number): number {
  if (value <= 4) return Math.max(4, Math.ceil(value));
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  for (const step of [1, 2, 4, 5, 6, 8, 10]) {
    if (step * base >= value) return step * base;
  }
  return 10 * base;
}

const numberFmt = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
const dayFmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" });
/** Etiqueta legible para un día YYYY-MM-DD (mediodía UTC ≈ mismo día en Chile). */
const shortDay = (isoDay: string) => dayFmt.format(new Date(`${isoDay}T12:00:00Z`));

function linePath(points: { x: number; y: number }[]): string {
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
}

export function VisitsChart({ daily }: { daily: DailyPoint[] }) {
  const empty = daily.length === 0 || daily.every((point) => point.views === 0);
  const maxValue = niceCeil(
    Math.max(1, ...daily.map((point) => Math.max(point.views, point.visitors))),
  );
  const totalViews = daily.reduce((sum, point) => sum + point.views, 0);
  const peak = daily.reduce((best, point) => (point.views > best.views ? point : best), {
    label: "—",
    views: 0,
    visitors: 0,
  });

  const x = (index: number) =>
    PAD.left + (daily.length <= 1 ? PLOT_W / 2 : (index * PLOT_W) / (daily.length - 1));
  const y = (value: number) => PAD.top + PLOT_H - (value / maxValue) * PLOT_H;

  const viewPoints = daily.map((point, index) => ({ x: x(index), y: y(point.views) }));
  const visitorPoints = daily.map((point, index) => ({ x: x(index), y: y(point.visitors) }));
  const areaPath =
    viewPoints.length > 1
      ? `${linePath(viewPoints)} L${viewPoints.at(-1)?.x},${y(0)} L${viewPoints[0]?.x},${y(0)} Z`
      : "";
  const ticks = [0, 1, 2, 3, 4].map((step) => (maxValue / 4) * step);
  const xLabels = [0, Math.floor((daily.length - 1) / 2), daily.length - 1]
    .filter(
      (index, position, list) =>
        index >= 0 && index < daily.length && list.indexOf(index) === position,
    )
    .map((index) => ({ index, label: shortDay(daily[index].label) }));
  const showDots = daily.length <= 31;

  const ariaLabel = empty
    ? "Evolución de visitas: sin páginas vistas en el período seleccionado."
    : `Evolución diaria de visitas entre el ${daily[0].label} y el ${daily.at(-1)?.label}: ${numberFmt.format(totalViews)} páginas vistas en total, con un máximo de ${numberFmt.format(peak.views)} el ${peak.label}. La segunda serie (gris) corresponde a visitantes únicos por día.`;

  return (
    <figure className="mt-6">
      <div role="img" aria-label={ariaLabel}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full"
          role="presentation"
          aria-hidden="true"
        >
          <title>{ariaLabel}</title>
          {/* Rejilla horizontal + rótulos del eje Y */}
          {ticks.map((value) => (
            <g key={value}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y(value)}
                y2={y(value)}
                stroke="var(--color-line)"
                strokeWidth={value === 0 ? 1.5 : 1}
                strokeDasharray={value === 0 ? undefined : "2 4"}
              />
              <text
                x={PAD.left - 6}
                y={y(value) + 3}
                textAnchor="end"
                fontSize={9}
                fill="var(--color-muted)"
              >
                {numberFmt.format(value)}
              </text>
            </g>
          ))}
          {areaPath ? <path d={areaPath} fill="var(--color-accent)" fillOpacity={0.12} /> : null}
          <path
            d={linePath(viewPoints)}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={linePath(visitorPoints)}
            fill="none"
            stroke="var(--color-muted)"
            strokeWidth={1.5}
            strokeOpacity={0.85}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {showDots
            ? daily.map((point, index) =>
                point.views > 0 ? (
                  <circle
                    key={point.label}
                    cx={x(index)}
                    cy={y(point.views)}
                    r={2.4}
                    fill="var(--color-accent)"
                  >
                    <title>{`${point.label}: ${point.views} vistas · ${point.visitors} visitantes`}</title>
                  </circle>
                ) : null,
              )
            : null}
          {/* Rótulos del eje X (inicio, medio, fin) */}
          {xLabels.map(({ index, label }) => (
            <text
              key={`${index}-${label}`}
              x={x(index)}
              y={HEIGHT - 10}
              textAnchor={index === 0 ? "start" : index === daily.length - 1 ? "end" : "middle"}
              fontSize={9}
              fill="var(--color-muted)"
            >
              {label}
            </text>
          ))}
        </svg>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[10px] text-muted">
        <span className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-0.5 w-5 bg-accent" /> Páginas vistas
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-0.5 w-5 bg-muted" /> Visitantes
            únicos
          </span>
        </span>
        <span>
          {numberFmt.format(totalViews)} vistas · pico de {numberFmt.format(peak.views)} (
          {peak.label})
        </span>
      </figcaption>
    </figure>
  );
}
