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

function buildAreaPath(viewPoints: { x: number; y: number }[], zeroY: number): string {
  if (viewPoints.length <= 1) return "";
  const first = viewPoints[0];
  const last = viewPoints[viewPoints.length - 1];
  return `${linePath(viewPoints)} L${last.x},${zeroY} L${first.x},${zeroY} Z`;
}

function buildXLabels(daily: DailyPoint[]) {
  const candidates = [0, Math.floor((daily.length - 1) / 2), daily.length - 1];
  return candidates
    .filter((index, pos, list) => index >= 0 && index < daily.length && list.indexOf(index) === pos)
    .map((index) => ({ index, label: shortDay(daily[index].label) }));
}

function buildAriaLabel(daily: DailyPoint[], totalViews: number, peak: DailyPoint): string {
  const empty = daily.length === 0 || daily.every((point) => point.views === 0);
  if (empty) return "Evolución de visitas: sin páginas vistas en el período seleccionado.";
  const lastLabel = daily[daily.length - 1].label;
  return `Evolución diaria de visitas entre el ${daily[0].label} y el ${lastLabel}: ${numberFmt.format(totalViews)} páginas vistas en total, con un máximo de ${numberFmt.format(peak.views)} el ${peak.label}. La segunda serie (gris) corresponde a visitantes únicos por día.`;
}

function buildVisitsGeometry(daily: DailyPoint[]) {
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

  return {
    totalViews,
    peak,
    x,
    y,
    viewPoints,
    visitorPoints,
    areaPath: buildAreaPath(viewPoints, y(0)),
    ticks: [0, 1, 2, 3, 4].map((step) => (maxValue / 4) * step),
    xLabels: buildXLabels(daily),
    showDots: daily.length <= 31,
    ariaLabel: buildAriaLabel(daily, totalViews, peak),
  };
}

function xLabelAnchor(index: number, count: number): "start" | "end" | "middle" {
  if (index === 0) return "start";
  return index === count - 1 ? "end" : "middle";
}

type VisitsModel = ReturnType<typeof buildVisitsGeometry>;

function GridLines({ model }: { model: VisitsModel }) {
  return model.ticks.map((value) => (
    <g key={value}>
      <line
        x1={PAD.left}
        x2={WIDTH - PAD.right}
        y1={model.y(value)}
        y2={model.y(value)}
        stroke="var(--color-line)"
        strokeWidth={value === 0 ? 1.5 : 1}
        strokeDasharray={value === 0 ? undefined : "2 4"}
      />
      <text
        x={PAD.left - 6}
        y={model.y(value) + 3}
        textAnchor="end"
        fontSize={9}
        fill="var(--color-muted)"
      >
        {numberFmt.format(value)}
      </text>
    </g>
  ));
}

function SeriesLines({ model }: { model: VisitsModel }) {
  return (
    <>
      {model.areaPath ? (
        <path d={model.areaPath} fill="var(--color-accent)" fillOpacity={0.12} />
      ) : null}
      <path
        d={linePath(model.viewPoints)}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={linePath(model.visitorPoints)}
        fill="none"
        stroke="var(--color-muted)"
        strokeWidth={1.5}
        strokeOpacity={0.85}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  );
}

function ViewDots({ daily, model }: { daily: DailyPoint[]; model: VisitsModel }) {
  if (!model.showDots) return null;
  return daily.map((point, index) =>
    point.views > 0 ? (
      <circle
        key={point.label}
        cx={model.x(index)}
        cy={model.y(point.views)}
        r={2.4}
        fill="var(--color-accent)"
      >
        <title>{`${point.label}: ${point.views} vistas · ${point.visitors} visitantes`}</title>
      </circle>
    ) : null,
  );
}

function XAxisLabels({ count, model }: { count: number; model: VisitsModel }) {
  return model.xLabels.map(({ index, label }) => (
    <text
      key={`${index}-${label}`}
      x={model.x(index)}
      y={HEIGHT - 10}
      textAnchor={xLabelAnchor(index, count)}
      fontSize={9}
      fill="var(--color-muted)"
    >
      {label}
    </text>
  ));
}

function VisitsCaption({ model }: { model: VisitsModel }) {
  return (
    <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[10px] text-muted">
      <span className="flex flex-wrap items-center gap-4">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-0.5 w-5 bg-accent" /> Páginas vistas
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-0.5 w-5 bg-muted" /> Visitantes únicos
        </span>
      </span>
      <span>
        {numberFmt.format(model.totalViews)} vistas · pico de {numberFmt.format(model.peak.views)} (
        {model.peak.label})
      </span>
    </figcaption>
  );
}

export function VisitsChart({ daily }: { daily: DailyPoint[] }) {
  const model = buildVisitsGeometry(daily);

  return (
    <figure className="mt-6">
      <div role="img" aria-label={model.ariaLabel}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full"
          role="presentation"
          aria-hidden="true"
        >
          <title>{model.ariaLabel}</title>
          <GridLines model={model} />
          <SeriesLines model={model} />
          <ViewDots daily={daily} model={model} />
          <XAxisLabels count={daily.length} model={model} />
        </svg>
      </div>
      <VisitsCaption model={model} />
    </figure>
  );
}
