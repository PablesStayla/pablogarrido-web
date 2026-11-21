"use client";

import { useMemo, useState } from "react";
import { addIsoDays } from "@/lib/analytics/date-range";
import {
  buildDailyPerformanceSeries,
  type DailyErrorPoint,
  filterErrorsInRange,
  filterPerformanceSamples,
  formatVitalValue,
  HEALTH_LABELS,
  type PerformanceSample,
  summarizeMetricRange,
  summarizePerformanceByPath,
  translateDeviceLabel,
  VITAL_METRICS,
  type VitalHealth,
  type VitalMetricName,
} from "@/lib/analytics/performance";
import { buildHealthStackData } from "@/lib/analytics/performance-d3";
import { PerformanceD3Secondary } from "./performance-d3-secondary";
import { PerformanceD3Timeline } from "./performance-d3-timeline";

type Props = {
  samples: PerformanceSample[];
  dailyErrors: DailyErrorPoint[];
  dayKeys: string[];
  initialFrom: string;
  initialTo: string;
  sampleCapped?: boolean;
};

const HEALTH_BADGE_CLASS: Record<VitalHealth, string> = {
  good: "text-[var(--color-cwv-good)] border-[var(--color-cwv-good)]/40 bg-[var(--color-cwv-good)]/10",
  "needs-improvement":
    "text-[var(--color-cwv-warn)] border-[var(--color-cwv-warn)]/40 bg-[var(--color-cwv-warn)]/10",
  poor: "text-[var(--color-cwv-poor)] border-[var(--color-cwv-poor)]/40 bg-[var(--color-cwv-poor)]/10",
};

const HEALTH_DOT_CLASS: Record<VitalHealth, string> = {
  good: "bg-[var(--color-cwv-good)]",
  "needs-improvement": "bg-[var(--color-cwv-warn)]",
  poor: "bg-[var(--color-cwv-poor)]",
};

function clampRange(nextFrom: string, nextTo: string, minDay: string, maxDay: string) {
  const clampedFrom = nextFrom < minDay ? minDay : nextFrom > maxDay ? maxDay : nextFrom;
  const clampedTo = nextTo > maxDay ? maxDay : nextTo < minDay ? minDay : nextTo;
  return clampedFrom <= clampedTo
    ? { from: clampedFrom, to: clampedTo }
    : { from: clampedTo, to: clampedFrom };
}

export function PerformanceMetricsDashboard({
  samples,
  dailyErrors,
  dayKeys,
  initialFrom,
  initialTo,
  sampleCapped = false,
}: Props) {
  const [selectedMetric, setSelectedMetric] = useState<VitalMetricName>("LCP");
  const [fromDay, setFromDay] = useState(initialFrom);
  const [toDay, setToDay] = useState(initialTo);
  const [device, setDevice] = useState<string>("all");

  const availableDevices = useMemo(() => {
    const found = new Set<string>();
    for (const item of samples) {
      if (item.device) found.add(item.device);
    }
    return ["all", ...Array.from(found).sort()];
  }, [samples]);

  const dateDeviceSamples = useMemo(
    () => filterPerformanceSamples(samples, { fromDay, toDay, device }),
    [samples, fromDay, toDay, device],
  );

  const metricSummary = useMemo(
    () => summarizeMetricRange(dateDeviceSamples, selectedMetric),
    [dateDeviceSamples, selectedMetric],
  );

  const allMetricSummaries = useMemo(
    () => VITAL_METRICS.map((metric) => summarizeMetricRange(dateDeviceSamples, metric)),
    [dateDeviceSamples],
  );

  const fullSeries = useMemo(() => {
    const deviceSamples = filterPerformanceSamples(samples, { device });
    return buildDailyPerformanceSeries(deviceSamples, dayKeys, selectedMetric, dailyErrors);
  }, [samples, dayKeys, selectedMetric, dailyErrors, device]);

  const activeSeries = useMemo(
    () =>
      buildDailyPerformanceSeries(
        dateDeviceSamples,
        dayKeys,
        selectedMetric,
        dailyErrors,
        fromDay,
        toDay,
      ),
    [dateDeviceSamples, dayKeys, selectedMetric, dailyErrors, fromDay, toDay],
  );

  const healthStack = useMemo(() => buildHealthStackData(dateDeviceSamples), [dateDeviceSamples]);

  const routeRows = useMemo(
    () => summarizePerformanceByPath(dateDeviceSamples, selectedMetric, 7),
    [dateDeviceSamples, selectedMetric],
  );

  const filteredErrors = useMemo(
    () => filterErrorsInRange(dailyErrors, fromDay, toDay),
    [dailyErrors, fromDay, toDay],
  );

  function applyDates(nextFrom: string, nextTo: string) {
    const normalized = clampRange(nextFrom, nextTo, initialFrom, initialTo);
    setFromDay(normalized.from);
    setToDay(normalized.to);
  }

  function applyQuickDays(daysBack: number) {
    const start = addIsoDays(initialTo, -(daysBack - 1));
    applyDates(start, initialTo);
  }

  const isNarrowed = fromDay !== initialFrom || toDay !== initialTo;
  const pctFmt = (v: number) =>
    new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(v);

  return (
    <div className="mt-5">
      {/* Barra de filtros por fecha y dispositivo */}
      <div className="flex flex-col gap-4 border border-line bg-surface/50 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="perf-filter-from"
                className="mb-1 block text-[10px] font-medium tracking-wider text-muted uppercase"
              >
                Desde
              </label>
              <input
                id="perf-filter-from"
                type="date"
                value={fromDay}
                min={initialFrom}
                max={toDay}
                onChange={(event) => event.target.value && applyDates(event.target.value, toDay)}
                className="min-h-9 border border-line bg-bg px-2.5 py-1.5 text-xs text-ink tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="perf-filter-to"
                className="mb-1 block text-[10px] font-medium tracking-wider text-muted uppercase"
              >
                Hasta
              </label>
              <input
                id="perf-filter-to"
                type="date"
                value={toDay}
                min={fromDay}
                max={initialTo}
                onChange={(event) => event.target.value && applyDates(fromDay, event.target.value)}
                className="min-h-9 border border-line bg-bg px-2.5 py-1.5 text-xs text-ink tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyDates(initialFrom, initialTo)}
                aria-pressed={!isNarrowed}
                className={`min-h-9 border px-2.5 py-1.5 text-xs transition-colors ${
                  !isNarrowed
                    ? "border-ink bg-ink text-bg"
                    : "border-line bg-bg text-muted hover:border-accent hover:text-accent"
                }`}
              >
                Todo el rango
              </button>
              {[7, 14]
                .filter((daysBack) => dayKeys.length > daysBack)
                .map((daysBack) => {
                  const targetFrom = addIsoDays(initialTo, -(daysBack - 1));
                  const active = fromDay === targetFrom && toDay === initialTo;
                  return (
                    <button
                      key={daysBack}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyQuickDays(daysBack)}
                      className={`min-h-9 border px-2.5 py-1.5 text-xs transition-colors ${
                        active
                          ? "border-ink bg-ink text-bg"
                          : "border-line bg-bg text-muted hover:border-accent hover:text-accent"
                      }`}
                    >
                      Últimos {daysBack} días
                    </button>
                  );
                })}
              {isNarrowed ? (
                <button
                  type="button"
                  onClick={() => applyDates(initialFrom, initialTo)}
                  className="min-h-9 border border-accent px-2.5 py-1.5 text-xs text-accent transition-colors hover:bg-accent hover:text-bg"
                >
                  Restablecer fechas
                </button>
              ) : null}
            </div>
          </div>

          {availableDevices.length > 1 ? (
            <fieldset className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0">
              <legend className="sr-only">Filtrar métricas por dispositivo</legend>
              {availableDevices.map((dev) => {
                const active = dev === device;
                return (
                  <button
                    key={dev}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDevice(dev)}
                    className={`min-h-9 border px-2.5 py-1.5 text-xs transition-colors ${
                      active
                        ? "border-ink bg-ink text-bg"
                        : "border-line bg-bg text-muted hover:border-accent hover:text-accent"
                    }`}
                  >
                    {dev === "all" ? "Todos los dispositivos" : translateDeviceLabel(dev)}
                  </button>
                );
              })}
            </fieldset>
          ) : null}
        </div>
      </div>

      {/* Selector de Web Vital */}
      <fieldset className="m-0 mt-4 grid gap-3 border-0 p-0 sm:grid-cols-2 lg:grid-cols-5">
        <legend className="sr-only">Seleccionar métrica Core Web Vital</legend>
        {allMetricSummaries.map((item) => {
          const active = item.metric === selectedMetric;
          return (
            <button
              key={item.metric}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedMetric(item.metric)}
              className={`border p-3.5 text-left transition-colors ${
                active ? "border-accent bg-surface" : "border-line bg-bg hover:border-accent/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium tracking-wider text-muted uppercase">
                  {item.metric} · p75
                </span>
                {item.health ? (
                  <span
                    aria-hidden="true"
                    className={`inline-block size-2 ${HEALTH_DOT_CLASS[item.health]}`}
                  />
                ) : null}
              </div>
              <p className="mt-2 font-serif text-2xl text-ink tabular-nums">
                {formatVitalValue(item.metric, item.p75)}
              </p>
              <p className="mt-1 text-[10px] text-muted tabular-nums">
                {item.samples} muestras
                {item.samples > 0 && item.samples < 20 ? " · muestra baja" : ""}
              </p>
            </button>
          );
        })}
      </fieldset>

      {/* Tarjetas resumen del rango seleccionado */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="border border-line bg-bg p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs text-muted">{selectedMetric} · Percentil 75</h3>
            {metricSummary.health ? (
              <span
                className={`border px-2 py-0.5 text-[10px] font-medium ${HEALTH_BADGE_CLASS[metricSummary.health]}`}
              >
                {HEALTH_LABELS[metricSummary.health]}
              </span>
            ) : null}
          </div>
          <p className="mt-2 font-serif text-2xl text-accent tabular-nums">
            {formatVitalValue(selectedMetric, metricSummary.p75)}
          </p>
          <p className="mt-1 text-[10px] text-muted">
            {metricSummary.samples > 0
              ? `${pctFmt(metricSummary.goodPct)} % en zona óptima`
              : "Sin muestras en el filtro actual"}
          </p>
        </div>

        <div className="border border-line bg-bg p-4">
          <h3 className="text-xs text-muted">Mediana (p50) y cola (p95)</h3>
          <p className="mt-2 font-serif text-2xl tabular-nums">
            {formatVitalValue(selectedMetric, metricSummary.p50)}
          </p>
          <p className="mt-1 text-[10px] text-muted tabular-nums">
            p95: {formatVitalValue(selectedMetric, metricSummary.p95)}
          </p>
        </div>

        <div className="border border-line bg-bg p-4">
          <h3 className="text-xs text-muted">Muestras en fechas</h3>
          <p className="mt-2 font-serif text-2xl tabular-nums">{metricSummary.samples}</p>
          <p className="mt-1 text-[10px] text-muted tabular-nums">
            {fromDay} → {toDay}
          </p>
        </div>

        <div className="border border-line bg-bg p-4">
          <h3 className="text-xs text-muted">Errores del navegador</h3>
          <p className="mt-2 font-serif text-2xl tabular-nums">{filteredErrors}</p>
          <p className="mt-1 text-[10px] text-muted">
            Solo categoría en el intervalo; sin datos sensibles.
          </p>
        </div>
      </div>

      {/* Gráfico principal D3 + Brush de fechas */}
      <PerformanceD3Timeline
        metric={selectedMetric}
        series={activeSeries}
        fullSeries={fullSeries}
        fromDay={fromDay}
        toDay={toDay}
        onBrushRange={applyDates}
      />

      {/* Gráficos D3 secundarios: Salud apilada + Desglose por ruta */}
      <PerformanceD3Secondary
        metric={selectedMetric}
        healthStack={healthStack}
        routeRows={routeRows}
      />

      {/* Tabla desplegable accesible equivalente */}
      <details className="mt-4 text-xs">
        <summary className="cursor-pointer text-accent">
          Ver tabla diaria de rendimiento ({selectedMetric})
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className="py-2 pr-3 font-normal">
                  Fecha (Chile)
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  p50
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  p75
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  p95
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Muestras
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Errores
                </th>
              </tr>
            </thead>
            <tbody>
              {activeSeries.map((row) => (
                <tr key={row.day} className="border-t border-line">
                  <td className="py-1.5 pr-3 tabular-nums">{row.day}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {formatVitalValue(selectedMetric, row.p50)}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {formatVitalValue(selectedMetric, row.p75)}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {formatVitalValue(selectedMetric, row.p95)}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{row.samples}</td>
                  <td className="py-1.5 text-right tabular-nums">{row.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {sampleCapped ? (
        <p className="mt-4 text-xs text-muted">
          Cálculo limitado a las 10.000 mediciones más recientes del período.
        </p>
      ) : null}
    </div>
  );
}
