"use client";

import { useMemo, useState } from "react";
import report from "@/lib/industrial-demo.json";

type Shift = "Todos" | "A" | "B" | "C";
type Metric = "recovery_pct" | "energy_kwh_t" | "water_m3_t";

const METRICS: Record<Metric, { label: string; unit: string; digits: number }> = {
  recovery_pct: { label: "Recuperación", unit: "%", digits: 2 },
  energy_kwh_t: { label: "Energía específica", unit: "kWh/t", digits: 2 },
  water_m3_t: { label: "Agua específica", unit: "m³/t", digits: 3 },
};
const SHIFTS: Shift[] = ["Todos", "A", "B", "C"];
const KEYS: Metric[] = ["recovery_pct", "energy_kwh_t", "water_m3_t"];
type Observation = (typeof report.records)[number];
type SeriesRow = {
  fecha: string;
  recovery_pct: number;
  energy_kwh_t: number;
  water_m3_t: number;
};

function average(rows: Observation[], key: Metric): number {
  return rows.reduce((total, row) => total + row[key], 0) / (rows.length || 1);
}

function formatNumber(value: number, digits: number): string {
  return value.toLocaleString("es-CL", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

function computeScale(series: SeriesRow[], metric: Metric) {
  const values = series.map((row) => row[metric]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, metric === "water_m3_t" ? 0.01 : 0.6);
  const low = min - span * 0.18;
  const high = max + span * 0.18;
  const x = (i: number) => 55 + (i / Math.max(series.length - 1, 1)) * 670;
  const y = (v: number) => 236 - ((v - low) / (high - low)) * 196;
  const path = series.map((row, i) => `${x(i).toFixed(1)},${y(row[metric]).toFixed(1)}`).join(" ");
  return { low, high, x, y, path };
}

function AnalyticsHeader() {
  return (
    <div className="border-b border-line bg-surface px-5 py-6 md:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">
            Caso reproducible · Python + SQL + React
          </p>
          <h3 className="mt-2 font-serif text-2xl tracking-tight md:text-3xl">
            Observatorio de procesos
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Datos de 21 días y tres turnos de una concentradora ficticia. El pipeline valida
            registros, calcula indicadores metalúrgicos y agrega series temporales mediante SQLite.
          </p>
        </div>
        <span className="border border-accent px-3 py-1.5 text-xs font-semibold tracking-wide text-accent">
          DATOS 100 % SINTÉTICOS
        </span>
      </div>
    </div>
  );
}

function ShiftFilterBar({ shift, onSelect }: { shift: Shift; onSelect: (next: Shift) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 md:px-8">
      <span className="text-xs font-medium tracking-wider text-muted uppercase">
        Filtrar por turno
      </span>
      <fieldset className="flex flex-wrap gap-1">
        <legend className="sr-only">Filtro de turno</legend>
        {SHIFTS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === shift}
            onClick={() => onSelect(option)}
            className={
              option === shift
                ? "border border-ink bg-ink px-3 py-2 text-xs text-bg"
                : "border border-line px-3 py-2 text-xs text-muted hover:border-accent hover:text-accent"
            }
          >
            {option}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function AnalyticsKpiGrid({
  headline,
  validCount,
}: {
  headline: Array<{ key: Metric; value: number }>;
  validCount: number;
}) {
  return (
    <div
      aria-live="polite"
      className="grid gap-px border-b border-line bg-line sm:grid-cols-2 lg:grid-cols-4"
    >
      {headline.map(({ key, value }) => (
        <div className="bg-bg px-5 py-6 md:px-7" key={key}>
          <p className="text-xs text-muted">{METRICS[key].label} media</p>
          <p className="mt-2 font-serif text-3xl tabular-nums">
            {formatNumber(value, METRICS[key].digits)}
            <span className="ml-1 text-sm text-muted">{METRICS[key].unit}</span>
          </p>
        </div>
      ))}
      <div className="bg-bg px-5 py-6 md:px-7">
        <p className="text-xs text-muted">Registros válidos</p>
        <p className="mt-2 font-serif text-3xl tabular-nums">{validCount}</p>
        <p className="mt-1 text-xs text-muted">de {report.quality.recibidos} entradas originales</p>
      </div>
    </div>
  );
}

function AnalyticsChart({
  series,
  metric,
  shift,
}: {
  series: SeriesRow[];
  metric: Metric;
  shift: Shift;
}) {
  const config = METRICS[metric];
  const { low, high, x, y, path } = computeScale(series, metric);
  const axisDigits = metric === "water_m3_t" ? 2 : 1;

  return (
    <svg
      viewBox="0 0 760 284"
      role="img"
      aria-label={`Serie diaria de ${config.label} para turno ${shift}`}
      className="mt-6 w-full"
    >
      {[0, 1, 2, 3, 4].map((step) => {
        const yy = 40 + step * 49;
        const label = high - (step / 4) * (high - low);
        return (
          <g key={step}>
            <line x1="55" x2="725" y1={yy} y2={yy} stroke="var(--color-line)" />
            <text x="47" y={yy + 4} fontSize="11" textAnchor="end" fill="var(--color-muted)">
              {formatNumber(label, axisDigits)}
            </text>
          </g>
        );
      })}
      <polyline
        points={path}
        stroke="var(--color-accent)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {series.map((row, i) => (
        <circle key={row.fecha} cx={x(i)} cy={y(row[metric])} r="3" fill="var(--color-accent)">
          <title>{`${row.fecha}: ${formatNumber(row[metric], config.digits)} ${config.unit}`}</title>
        </circle>
      ))}
      {series.map((row, i) =>
        i % 5 === 0 || i === series.length - 1 ? (
          <text
            key={row.fecha}
            x={x(i)}
            y="268"
            textAnchor="middle"
            fontSize="11"
            fill="var(--color-muted)"
          >
            {shortDate(row.fecha)}
          </text>
        ) : null,
      )}
    </svg>
  );
}

function AnalyticsDataTable({ series }: { series: SeriesRow[] }) {
  return (
    <details className="mt-6 border border-line">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium hover:text-accent">
        Ver tabla accesible de valores por fecha
      </summary>
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[530px] text-sm">
          <caption className="sr-only">
            Valores de recuperación, energía y agua específicas por fecha y filtro de turno
          </caption>
          <thead className="bg-surface text-xs text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 text-left">
                Fecha
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Recuperación (%)
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Energía (kWh/t)
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Agua (m³/t)
              </th>
            </tr>
          </thead>
          <tbody>
            {series.map((row) => (
              <tr key={row.fecha} className="border-t border-line">
                <th scope="row" className="px-4 py-3 text-left font-medium">
                  {row.fecha}
                </th>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatNumber(row.recovery_pct, 2)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatNumber(row.energy_kwh_t, 2)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatNumber(row.water_m3_t, 3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function AnalyticsQualityNotes({ alertCount }: { alertCount: number }) {
  const rejected = report.quality.rechazados[0];
  return (
    <div className="grid gap-px border-t border-line bg-line md:grid-cols-2">
      <div className="bg-bg p-5 md:p-8">
        <h4 className="font-serif text-xl">Control de calidad</h4>
        <p className="mt-3 text-sm leading-7 text-muted">
          {report.quality.recibidos} registros recibidos · {report.quality.validos} válidos ·{" "}
          {report.quality.rechazados.length} excluido por campo vacío. El dato faltante no se
          reemplaza con un valor inventado.
        </p>
        <p className="mt-3 text-sm leading-7 text-muted">
          {alertCount} alerta(s) en el filtro actual. Regla demostrativa: potencia superior a 9.000
          kW; se conserva el dato para inspección.
        </p>
        <p className="mt-3 text-xs text-muted">
          Caso rechazado: {rejected.fecha}, turno {rejected.turno} ({rejected.motivo}).
        </p>
      </div>
      <div className="bg-surface p-5 md:p-8">
        <h4 className="font-serif text-xl">Del dato a la decisión</h4>
        <p className="mt-3 text-sm leading-7 text-muted">
          Este caso permite identificar variaciones entre turnos, revisar observaciones inusuales y
          comprobar el efecto de datos incompletos sobre indicadores de proceso. No permite inferir
          causalidad ni afirmar mejoras operacionales.
        </p>
        <p className="mt-4 font-mono text-[11px] leading-6 text-muted">
          ETL: analytics/industrial/pipeline.py
          <br />
          Base de datos: SQLite en memoria
          <br />
          Agregación: SELECT fecha, AVG(...) GROUP BY fecha
          <br />
          Salida versionada: src/lib/industrial-demo.json
        </p>
      </div>
    </div>
  );
}

export function IndustrialAnalytics() {
  const [shift, setShift] = useState<Shift>("Todos");
  const [metric, setMetric] = useState<Metric>("recovery_pct");
  const filtered = useMemo(
    () => report.records.filter((row) => shift === "Todos" || row.turno === shift),
    [shift],
  );
  // Para Todos se utiliza la agregación calculada en SQLite; por turno, la serie individual.
  const series: SeriesRow[] = shift === "Todos" ? report.daily : filtered;
  const headline = KEYS.map((key) => ({
    key,
    value:
      shift === "Todos"
        ? report.summary[key]
        : Number(average(filtered, key).toFixed(METRICS[key].digits)),
  }));
  const alertCount = filtered.filter((row) => row.alerta === 1).length;

  return (
    <div className="overflow-hidden border border-line bg-bg">
      <AnalyticsHeader />
      <ShiftFilterBar shift={shift} onSelect={setShift} />
      <AnalyticsKpiGrid headline={headline} validCount={filtered.length} />

      <div className="px-5 py-7 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div aria-live="polite">
            <h4 className="font-serif text-xl">Evolución por día</h4>
            <p className="mt-1 text-xs text-muted">
              {shift === "Todos"
                ? "Promedio diario calculado con SQL"
                : `Lecturas del turno ${shift}`}
            </p>
          </div>
          <fieldset className="flex flex-wrap gap-1">
            <legend className="sr-only">Indicador del gráfico</legend>
            {KEYS.map((key) => (
              <button
                type="button"
                key={key}
                onClick={() => setMetric(key)}
                aria-pressed={key === metric}
                className={
                  key === metric
                    ? "border border-accent bg-surface px-3 py-2 text-xs text-accent"
                    : "border border-line px-3 py-2 text-xs text-muted hover:border-accent"
                }
              >
                {METRICS[key].label}
              </button>
            ))}
          </fieldset>
        </div>
        <AnalyticsChart series={series} metric={metric} shift={shift} />
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Indicadores ilustrativos: recuperación calculada con fórmula de dos productos; energía y
          agua específicas divididas por tonelaje. Los promedios por turno no representan
          estimaciones de producción real.
        </p>
        <AnalyticsDataTable series={series} />
      </div>

      <AnalyticsQualityNotes alertCount={alertCount} />
    </div>
  );
}
