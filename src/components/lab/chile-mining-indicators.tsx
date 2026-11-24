"use client";

import { useMemo, useState } from "react";
import {
  annualChanges,
  type MiningObservation,
  movingAverageBacktest,
  trailingAverage,
} from "@/lib/mining-wdi";

type Display = "raw" | "change";
type ChartPoint = { year: number; value: number | null };

function display(value: number, decimals = 1): string {
  return value.toLocaleString("es-CL", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatSignedPp(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined) return "N/D";
  const sign = value > 0 ? "+" : "";
  return `${sign}${display(value, decimals)}`;
}

function buildChartGeometry(displayed: ChartPoint[]) {
  const values = displayed.flatMap((item) => (item.value === null ? [] : [item.value]));
  const boundMin = Math.min(0, ...values);
  const boundMax = Math.max(1, ...values);
  const padding = Math.max((boundMax - boundMin) * 0.12, 0.3);
  const min = boundMin - padding;
  const max = boundMax + padding;
  const x = (i: number) => 50 + (i / Math.max(displayed.length - 1, 1)) * 680;
  const y = (v: number) => 235 - ((v - min) / (max - min)) * 190;
  const polyline = displayed
    .map((point, index) =>
      point.value === null ? null : `${x(index).toFixed(1)},${y(point.value).toFixed(1)}`,
    )
    .filter((segment): segment is string => segment !== null)
    .join(" ");
  return { min, max, x, y, polyline };
}

function IndicatorsKpiStrip({
  latest,
  difference,
  totalCount,
}: {
  latest: MiningObservation;
  difference: number | null;
  totalCount: number;
}) {
  return (
    <div className="grid gap-px bg-line md:grid-cols-3">
      <div className="bg-bg p-6">
        <p className="text-xs text-muted">Última observación ({latest.year})</p>
        <p className="mt-2 font-serif text-4xl tabular-nums">
          {display(latest.percentage)} <span className="text-lg text-muted">%</span>
        </p>
        <p className="mt-2 text-xs text-muted">Menas y metales en exportaciones de mercancías</p>
      </div>
      <div className="bg-bg p-6">
        <p className="text-xs text-muted">Variación respecto del año previo</p>
        <p className="mt-2 font-serif text-4xl tabular-nums">
          {formatSignedPp(difference)}
          {difference === null ? null : <span className="ml-1 text-lg text-muted">pp</span>}
        </p>
        <p className="mt-2 text-xs text-muted">
          Diferencia en puntos porcentuales, no tasa de crecimiento
        </p>
      </div>
      <div className="bg-bg p-6">
        <p className="text-xs text-muted">Observaciones verificadas</p>
        <p className="mt-2 font-serif text-4xl tabular-nums">{totalCount}</p>
        <p className="mt-2 text-xs text-muted">Sin imputación de valores ausentes</p>
      </div>
    </div>
  );
}

function IndicatorsChart({
  displayed,
  displayMode,
  subtitle,
}: {
  displayed: ChartPoint[];
  displayMode: Display;
  subtitle: string;
}) {
  const { min, max, x, y, polyline } = buildChartGeometry(displayed);
  const unit = displayMode === "raw" ? "%" : "pp";

  return (
    <svg
      role="img"
      aria-label={`Evolución anual de menas y metales de Chile: ${subtitle}`}
      className="mt-6 w-full"
      viewBox="0 0 760 278"
    >
      {[0, 1, 2, 3, 4].map((tick) => {
        const yy = 37 + tick * 49;
        return (
          <g key={tick}>
            <line x1="50" y1={yy} x2="730" y2={yy} stroke="var(--color-line)" />
            <text x="43" y={yy + 4} textAnchor="end" fill="var(--color-muted)" fontSize="11">
              {display(max - (tick / 4) * (max - min))}
            </text>
          </g>
        );
      })}
      {displayMode === "change" ? (
        <line
          x1="50"
          x2="730"
          y1={y(0)}
          y2={y(0)}
          stroke="var(--color-muted)"
          strokeDasharray="5 5"
        />
      ) : null}
      <polyline
        points={polyline}
        stroke="var(--color-accent)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {displayed.map((point, i) =>
        point.value === null ? null : (
          <circle key={point.year} cx={x(i)} cy={y(point.value)} r="3" fill="var(--color-accent)">
            <title>{`${point.year}: ${display(point.value)} ${unit}`}</title>
          </circle>
        ),
      )}
      {displayed.map((point, i) =>
        i % 5 === 0 || i === displayed.length - 1 ? (
          <text
            key={point.year}
            x={x(i)}
            y="267"
            textAnchor="middle"
            fontSize="11"
            fill="var(--color-muted)"
          >
            {point.year}
          </text>
        ) : null,
      )}
    </svg>
  );
}

function formatNullablePct(value: number | null | undefined): string {
  return typeof value === "number" ? `${display(value, 2)} %` : "no disponible";
}

function BacktestSection({ observations }: { observations: MiningObservation[] }) {
  const backtest = movingAverageBacktest(observations);
  const recentAvg = trailingAverage(observations, observations.length - 1);

  return (
    <section className="bg-surface p-6 md:p-8">
      <p className="text-xs font-medium tracking-wider text-accent uppercase">
        Estadística reproducible
      </p>
      <h3 className="mt-2 font-serif text-2xl">Modelo base de tres años</h3>
      {backtest ? (
        <>
          <p className="mt-4 text-sm leading-7 text-muted">
            Evaluación retrospectiva: para cada año de prueba se utiliza exclusivamente la media de
            los tres años anteriores. Se contrasta con pronosticar el último valor observado, sin
            utilizar datos futuros en cada estimación.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="border border-line bg-bg p-4">
              <p className="text-xs text-muted">Error absoluto medio · 3 años</p>
              <p className="mt-2 font-serif text-2xl tabular-nums">
                {display(backtest.meanAbsoluteErrorPp, 2)} pp
              </p>
            </div>
            <div className="border border-line bg-bg p-4">
              <p className="text-xs text-muted">Error absoluto medio · persistencia</p>
              <p className="mt-2 font-serif text-2xl tabular-nums">
                {display(backtest.naiveErrorPp, 2)} pp
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">
            Evaluados: {backtest.evaluatedYears.join(", ")}. Proyección ilustrativa para{" "}
            {backtest.nextYear}: {formatNullablePct(backtest.indicativeEstimate)}. No es una
            predicción validada para decisiones financieras o industriales.
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted">
          Hay insuficientes años consecutivos para realizar esta evaluación.
        </p>
      )}
      <p className="mt-4 text-xs text-muted">
        Promedio móvil reciente: {formatNullablePct(recentAvg)}.
      </p>
    </section>
  );
}

function RecentObservationsTable({
  observations,
  changeByYear,
}: {
  observations: MiningObservation[];
  changeByYear: Map<number, number | null>;
}) {
  const recent = [...observations].reverse().slice(0, 8);
  return (
    <section className="bg-bg p-6 md:p-8">
      <p className="text-xs font-medium tracking-wider text-accent uppercase">Trazabilidad</p>
      <h3 className="mt-2 font-serif text-2xl">Últimas observaciones</h3>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Participación de menas y metales por año</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="py-2">
                Año
              </th>
              <th scope="col" className="py-2 text-right">
                Participación
              </th>
              <th scope="col" className="py-2 text-right">
                Cambio
              </th>
            </tr>
          </thead>
          <tbody>
            {recent.map((item) => {
              const change = changeByYear.get(item.year);
              const changeLabel =
                change === null || change === undefined ? "N/D" : `${formatSignedPp(change, 2)} pp`;
              return (
                <tr className="border-b border-line/60" key={item.year}>
                  <td className="py-2">{item.year}</td>
                  <td className="py-2 text-right tabular-nums">{display(item.percentage, 2)} %</td>
                  <td className="py-2 text-right tabular-nums">{changeLabel}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs leading-6 text-muted">
        Los valores pueden ser revisados por el Banco Mundial. No se rellenan años faltantes; cuando
        falta el año previo, el cambio interanual figura como no disponible.
      </p>
    </section>
  );
}

function modeButtonClass(active: boolean): string {
  return active
    ? "border border-ink bg-ink px-3 py-2 text-sm text-bg"
    : "border border-line px-3 py-2 text-sm text-muted";
}

function IndicatorsControls({
  start,
  choices,
  displayMode,
  onStartChange,
  onModeChange,
}: {
  start: number;
  choices: string[];
  displayMode: Display;
  onStartChange: (next: number) => void;
  onModeChange: (next: Display) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="wdi-start" className="text-sm text-muted">
        Desde
      </label>
      <select
        id="wdi-start"
        className="border border-line bg-bg px-3 py-2 text-sm"
        value={start}
        onChange={(event) => onStartChange(Number(event.target.value))}
      >
        {choices.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-pressed={displayMode === "raw"}
        className={modeButtonClass(displayMode === "raw")}
        onClick={() => onModeChange("raw")}
      >
        Participación
      </button>
      <button
        type="button"
        aria-pressed={displayMode === "change"}
        className={modeButtonClass(displayMode === "change")}
        onClick={() => onModeChange("change")}
      >
        Variación anual
      </button>
    </div>
  );
}

function buildDisplayedPoints(
  visible: MiningObservation[],
  displayMode: Display,
  changeByYear: Map<number, number | null>,
): ChartPoint[] {
  return visible.map((item) => ({
    year: item.year,
    value: displayMode === "raw" ? item.percentage : (changeByYear.get(item.year) ?? null),
  }));
}

export function ChileMiningIndicators({ observations }: { observations: MiningObservation[] }) {
  const [start, setStart] = useState(2010);
  const [displayMode, setDisplayMode] = useState<Display>("raw");

  const visible = useMemo(
    () => observations.filter((item) => item.year >= start),
    [observations, start],
  );
  const changeByYear = useMemo(
    () => new Map(annualChanges(observations).map((entry) => [entry.year, entry.changePp])),
    [observations],
  );

  if (observations.length === 0) {
    return (
      <div role="status" className="border border-line bg-bg p-6 text-sm text-muted">
        No fue posible obtener las observaciones del Banco Mundial en este momento. Intenta recargar
        en unos segundos.
      </div>
    );
  }

  const latest = observations[observations.length - 1];
  const previous = observations.find((item) => item.year === latest.year - 1);
  const difference = previous ? latest.percentage - previous.percentage : null;
  const displayed = buildDisplayedPoints(visible, displayMode, changeByYear);
  const choices = ["2000", "2005", "2010", "2015", "2020"].filter(
    (year) => Number(year) >= observations[0].year && Number(year) < latest.year - 3,
  );
  const subtitle =
    displayMode === "raw"
      ? "Participación de menas y metales (%)"
      : "Cambio interanual (puntos porcentuales)";

  return (
    <div className="border border-line bg-bg">
      <IndicatorsKpiStrip
        latest={latest}
        difference={difference}
        totalCount={observations.length}
      />
      <div className="px-5 py-8 md:px-8">
        <div className="flex flex-wrap justify-between gap-5">
          <div aria-live="polite">
            <h3 className="font-serif text-2xl">Evolución histórica</h3>
            <p className="mt-2 text-sm text-muted">{subtitle}</p>
          </div>
          <IndicatorsControls
            start={start}
            choices={choices}
            displayMode={displayMode}
            onStartChange={setStart}
            onModeChange={setDisplayMode}
          />
        </div>
        <IndicatorsChart displayed={displayed} displayMode={displayMode} subtitle={subtitle} />
        <p className="mt-3 text-xs leading-6 text-muted">
          La serie representa el valor agregado de menas y metales (no solo cobre) como porcentaje
          de las exportaciones de mercancías de Chile. No refleja toneladas producidas, recuperación
          metalúrgica ni variaciones de precio del cobre.
        </p>
      </div>
      <div className="grid gap-px border-t border-line bg-line md:grid-cols-2">
        <BacktestSection observations={observations} />
        <RecentObservationsTable observations={observations} changeByYear={changeByYear} />
      </div>
    </div>
  );
}
