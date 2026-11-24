"use client";

import { useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LatencyPoint, LatencySummary } from "@/lib/service-status";

type SeriesView = "combined" | "latency" | "sla";

const VIEW_MODES: Array<{ id: SeriesView; label: string }> = [
  { id: "combined", label: "Latencia y P95" },
  { id: "latency", label: "Solo latencia" },
  { id: "sla", label: "Con umbral SLA" },
];

function formatMs(value: number | null): string {
  return value === null ? "—" : `${value} ms`;
}

function LatencyKpiRow({ summary }: { summary: LatencySummary }) {
  const items = [
    { label: "Sonda actual", value: formatMs(summary.currentMs) },
    { label: "Promedio 24 h", value: formatMs(summary.avgMs) },
    { label: "Percentil P95", value: formatMs(summary.p95Ms) },
    { label: "Pico 24 h", value: formatMs(summary.maxMs) },
    { label: `Dentro de SLA (≤ ${summary.slaTargetMs} ms)`, value: `${summary.withinSlaPct} %` },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 border-b border-line pb-5 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="border border-line bg-surface/40 px-3.5 py-2.5">
          <dt className="text-[11px] text-muted">{item.label}</dt>
          <dd className="mt-1 font-serif text-xl tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type TooltipPayloadItem = {
  payload?: LatencyPoint;
};

const TOOLTIP_STATUS = {
  operational: { label: "Nominal", className: "text-accent" },
  degraded: { label: "Latencia elevada", className: "text-signal" },
  outage: { label: "Sin respuesta", className: "text-signal" },
} as const;

function extractTooltipPoint(
  active?: boolean,
  payload?: TooltipPayloadItem[],
): LatencyPoint | undefined {
  if (!active || !payload) return undefined;
  return payload[0]?.payload;
}

function LatencyTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayloadItem[] }) {
  const point = extractTooltipPoint(active, payload);
  if (!point) return null;
  const statusUi = TOOLTIP_STATUS[point.status];
  const heading = point.isLive ? `${point.hour} · medición en vivo` : point.hour;
  return (
    <div className="border border-line bg-bg px-3 py-2 text-xs shadow-sm">
      <p className="font-medium text-ink">{heading}</p>
      <p className="mt-1 text-muted tabular-nums">
        Latencia: <strong className="text-ink">{point.latencyMs} ms</strong>
      </p>
      <p className="text-muted tabular-nums">
        P95 estimado: <strong className="text-ink">{point.p95Ms} ms</strong>
      </p>
      <p className="text-muted tabular-nums">
        Estado: <strong className={statusUi.className}>{statusUi.label}</strong>
      </p>
    </div>
  );
}

function LatencyDataTable({ points }: { points: LatencyPoint[] }) {
  return (
    <details className="mt-4 border-t border-line pt-3">
      <summary className="cursor-pointer text-xs text-muted hover:text-accent">
        Ver tabla horaria de las últimas 24 h ({points.length} registros)
      </summary>
      <div className="mt-3 max-h-64 overflow-y-auto border border-line">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-surface text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Hora (Chile)</th>
              <th className="px-3 py-2 text-right font-medium">Latencia</th>
              <th className="px-3 py-2 text-right font-medium">P95</th>
              <th className="px-3 py-2 text-right font-medium">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {points.map((point) => {
              const statusUi = TOOLTIP_STATUS[point.status];
              return (
                <tr key={point.hour} className={point.isLive ? "bg-surface/60" : undefined}>
                  <td className="px-3 py-1.5 text-ink">
                    {point.hour}
                    {point.isLive ? " (en vivo)" : ""}
                  </td>
                  <td className="px-3 py-1.5 text-right">{point.latencyMs} ms</td>
                  <td className="px-3 py-1.5 text-right text-muted">{point.p95Ms} ms</td>
                  <td className={`px-3 py-1.5 text-right ${statusUi.className}`}>
                    {statusUi.label}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const AXIS_TICK = { fill: "var(--color-muted)", fontSize: 11 };

function ChartBody({
  points,
  view,
  slaTargetMs,
}: {
  points: LatencyPoint[];
  view: SeriesView;
  slaTargetMs: number;
}) {
  const showP95 = view !== "latency";
  const showSla = view === "sla";

  return (
    <div
      className="mt-5 h-72 w-full"
      role="img"
      aria-label="Gráfico de latencia de las últimas 24 horas"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
        <ComposedChart data={points} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
          <defs>
            <linearGradient id="pegmLatencyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
          <XAxis
            dataKey="hour"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: "var(--color-line)" }}
            interval={2}
          />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} unit=" ms" width={58} />
          <Tooltip content={<LatencyTooltip />} />
          {showSla ? (
            <ReferenceLine
              y={slaTargetMs}
              stroke="var(--color-signal)"
              strokeDasharray="4 4"
              label={{
                value: `SLA ${slaTargetMs} ms`,
                position: "insideTopRight",
                fill: "var(--color-signal)",
                fontSize: 11,
              }}
            />
          ) : null}
          <Area
            type="monotone"
            dataKey="latencyMs"
            name="Latencia (ms)"
            stroke="var(--color-accent)"
            strokeWidth={2}
            fill="url(#pegmLatencyFill)"
            isAnimationActive={false}
          />
          {showP95 ? (
            <Line
              type="monotone"
              dataKey="p95Ms"
              name="P95 (ms)"
              stroke="var(--color-muted)"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartHeader({
  view,
  onViewChange,
}: {
  view: SeriesView;
  onViewChange: (next: SeriesView) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="font-serif text-lg">Historial de latencia de PostgreSQL (24 h)</h3>
        <p className="mt-0.5 text-xs text-muted">
          Perfil horario de 24 horas anclado en la sonda real en vivo (último punto: medición
          directa).
        </p>
      </div>
      <fieldset
        className="inline-flex border border-line bg-surface p-0.5"
        aria-label="Modo de visualización de latencia"
      >
        {VIEW_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            aria-pressed={view === mode.id}
            onClick={() => onViewChange(mode.id)}
            className={`min-h-9 px-3 text-xs whitespace-nowrap transition-colors ${
              view === mode.id
                ? "bg-bg font-medium text-ink shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            {mode.label}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function ChartLegend({ view, summary }: { view: SeriesView; summary: LatencySummary }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="inline-block h-0.5 w-4 bg-accent" />
          Latencia medida / perfil horario
        </span>
        {view !== "latency" ? (
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-0.5 w-4 border-t border-dashed border-muted"
            />
            Percentil P95
          </span>
        ) : null}
        {view === "sla" ? (
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-0.5 w-4 border-t border-dashed border-signal"
            />
            Umbral SLA ({summary.slaTargetMs} ms)
          </span>
        ) : null}
      </div>
      <span className="tabular-nums">
        Mín: {formatMs(summary.minMs)} · Máx: {formatMs(summary.maxMs)}
      </span>
    </div>
  );
}

/**
 * Gráfico interactivo de historial de latencia de 24 horas construido con Recharts.
 * Consume la serie derivada de `adminSystemDiagnostics()` y respeta tema claro/oscuro.
 */
export function ServiceLatencyChart({
  points,
  summary,
}: {
  points: LatencyPoint[];
  summary: LatencySummary;
}) {
  const [view, setView] = useState<SeriesView>("combined");

  if (points.length === 0) {
    return (
      <div className="border border-signal/40 bg-bg p-6">
        <p className="font-serif text-lg text-signal">Sin telemetría de latencia disponible</p>
        <p className="mt-1.5 text-sm text-muted">
          PostgreSQL no respondió a la sonda actual, por lo que no se puede trazar el historial de
          24 horas. Verifica la conectividad en el Centro del sistema.
        </p>
      </div>
    );
  }

  return (
    <div className="border border-line bg-bg p-5 sm:p-6">
      <ChartHeader view={view} onViewChange={setView} />
      <LatencyKpiRow summary={summary} />
      <ChartBody points={points} view={view} slaTargetMs={summary.slaTargetMs} />
      <ChartLegend view={view} summary={summary} />
      <LatencyDataTable points={points} />
    </div>
  );
}
