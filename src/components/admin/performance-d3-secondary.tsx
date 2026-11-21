"use client";

import * as d3 from "d3";
import { useEffect, useRef, useState } from "react";
import {
  formatVitalValue,
  HEALTH_LABELS,
  type PathPerformanceRow,
  VITAL_META,
  type VitalHealth,
  type VitalMetricName,
} from "@/lib/analytics/performance";
import { formatAxisMetricValue, type HealthStackDatum } from "@/lib/analytics/performance-d3";

const STACK_KEYS = ["good", "needs-improvement", "poor"] as const;
const HEALTH_FILL: Record<VitalHealth, string> = {
  good: "var(--color-cwv-good)",
  "needs-improvement": "var(--color-cwv-warn)",
  poor: "var(--color-cwv-poor)",
};

const WIDTH = 520;
const HEIGHT = 210;
const STACK_MARGIN = { top: 10, right: 16, bottom: 26, left: 52 };
const ROUTE_MARGIN = { top: 10, right: 64, bottom: 26, left: 140 };

function renderHealthStackChart(
  svg: SVGSVGElement,
  data: readonly HealthStackDatum[],
  onHoverMetric: (datum: HealthStackDatum | null) => void,
) {
  const plotW = WIDTH - STACK_MARGIN.left - STACK_MARGIN.right;
  const plotH = HEIGHT - STACK_MARGIN.top - STACK_MARGIN.bottom;
  const root = d3
    .select(svg)
    .selectAll<SVGGElement, number>("g.stack-root")
    .data([0])
    .join("g")
    .attr("class", "stack-root")
    .attr("transform", `translate(${STACK_MARGIN.left},${STACK_MARGIN.top})`);

  const y = d3
    .scaleBand<VitalMetricName>()
    .domain(data.map((d) => d.metric))
    .range([0, plotH])
    .padding(0.32);

  const x = d3.scaleLinear().domain([0, 100]).range([0, plotW]);

  const stackGen = d3.stack<HealthStackDatum, (typeof STACK_KEYS)[number]>().keys(STACK_KEYS);
  const layers = stackGen([...data]);

  const yAxis = d3.axisLeft(y).tickSize(0);
  const yG = root
    .selectAll<SVGGElement, number>("g.y-axis")
    .data([0])
    .join("g")
    .attr("class", "y-axis");
  yG.call(yAxis);
  yG.select(".domain").remove();
  yG.selectAll("text")
    .attr("fill", "var(--color-ink)")
    .attr("font-size", 11)
    .attr("font-weight", 600);

  const xAxis = d3
    .axisBottom(x)
    .ticks(4)
    .tickFormat((val) => `${val} %`);
  const xG = root
    .selectAll<SVGGElement, number>("g.x-axis")
    .data([0])
    .join("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0,${plotH})`);
  xG.call(xAxis);
  xG.select(".domain").attr("stroke", "var(--color-line)");
  xG.selectAll("line").attr("stroke", "var(--color-line)");
  xG.selectAll("text").attr("fill", "var(--color-muted)").attr("font-size", 9);

  // Fondo neutro para métricas sin muestras aún
  root
    .selectAll<SVGRectElement, HealthStackDatum>("rect.stack-empty-bg")
    .data(data, (d) => d.metric)
    .join("rect")
    .attr("class", "stack-empty-bg")
    .attr("x", 0)
    .attr("width", plotW)
    .attr("y", (d) => y(d.metric) ?? 0)
    .attr("height", y.bandwidth())
    .attr("fill", "var(--color-surface)");

  const layerGroups = root
    .selectAll<SVGGElement, d3.Series<HealthStackDatum, (typeof STACK_KEYS)[number]>>(
      "g.stack-layer",
    )
    .data(layers, (d) => d.key)
    .join("g")
    .attr("class", "stack-layer")
    .attr("fill", (d) => HEALTH_FILL[d.key]);

  layerGroups
    .selectAll<SVGRectElement, d3.SeriesPoint<HealthStackDatum>>("rect.stack-seg")
    .data(
      (layer) => layer.filter((point) => point.data.samples > 0),
      (point) => point.data.metric,
    )
    .join("rect")
    .attr("class", "stack-seg")
    .attr("y", (d) => y(d.data.metric) ?? 0)
    .attr("height", y.bandwidth())
    .on("mouseenter", (_event, d) => onHoverMetric(d.data))
    .on("mouseleave", () => onHoverMetric(null))
    .transition()
    .duration(280)
    .attr("x", (d) => x(d[0]))
    .attr("width", (d) => Math.max(0, x(d[1]) - x(d[0])));
}

function renderRouteBreakdownChart(
  svg: SVGSVGElement,
  rows: readonly PathPerformanceRow[],
  metric: VitalMetricName,
  onHoverRoute: (row: PathPerformanceRow | null) => void,
) {
  const plotW = WIDTH - ROUTE_MARGIN.left - ROUTE_MARGIN.right;
  const plotH = HEIGHT - ROUTE_MARGIN.top - ROUTE_MARGIN.bottom;
  const root = d3
    .select(svg)
    .selectAll<SVGGElement, number>("g.route-root")
    .data([0])
    .join("g")
    .attr("class", "route-root")
    .attr("transform", `translate(${ROUTE_MARGIN.left},${ROUTE_MARGIN.top})`);

  if (!rows.length) {
    root.selectAll("*").remove();
    return;
  }

  const meta = VITAL_META[metric];
  const domainMax = Math.max(meta.goodMax * 1.15, (d3.max(rows, (r) => r.p75) ?? 0) * 1.15);

  const y = d3
    .scaleBand<string>()
    .domain(rows.map((r) => r.path))
    .range([0, plotH])
    .padding(0.32);

  const x = d3.scaleLinear().domain([0, domainMax]).range([0, plotW]);

  const yAxis = d3.axisLeft(y).tickSize(0);
  const yG = root
    .selectAll<SVGGElement, number>("g.y-axis")
    .data([0])
    .join("g")
    .attr("class", "y-axis");
  yG.call(yAxis);
  yG.select(".domain").remove();
  yG.selectAll<SVGTextElement, string>("text")
    .attr("fill", "var(--color-ink)")
    .attr("font-size", 10)
    .text((path) => (path.length > 20 ? `${path.slice(0, 18)}…` : path));

  const xAxis = d3
    .axisBottom(x)
    .ticks(4)
    .tickFormat((val) => formatAxisMetricValue(metric, Number(val)));
  const xG = root
    .selectAll<SVGGElement, number>("g.x-axis")
    .data([0])
    .join("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0,${plotH})`);
  xG.call(xAxis);
  xG.select(".domain").attr("stroke", "var(--color-line)");
  xG.selectAll("line").attr("stroke", "var(--color-line)");
  xG.selectAll("text").attr("fill", "var(--color-muted)").attr("font-size", 9);

  root
    .selectAll<SVGRectElement, PathPerformanceRow>("rect.route-bar")
    .data(rows, (d) => d.path)
    .join("rect")
    .attr("class", "route-bar")
    .attr("x", 0)
    .attr("y", (d) => y(d.path) ?? 0)
    .attr("height", y.bandwidth())
    .on("mouseenter", (_event, d) => onHoverRoute(d))
    .on("mouseleave", () => onHoverRoute(null))
    .transition()
    .duration(280)
    .attr("width", (d) => Math.max(2, x(d.p75)))
    .attr("fill", (d) => HEALTH_FILL[d.health]);

  root
    .selectAll<SVGTextElement, PathPerformanceRow>("text.route-val")
    .data(rows, (d) => d.path)
    .join("text")
    .attr("class", "route-val")
    .attr("y", (d) => (y(d.path) ?? 0) + y.bandwidth() / 2 + 3)
    .attr("font-size", 10)
    .attr("fill", "var(--color-muted)")
    .transition()
    .duration(280)
    .attr("x", (d) => x(d.p75) + 6)
    .text((d) => formatVitalValue(metric, d.p75));

  root
    .selectAll<SVGLineElement, number>("line.route-good-limit")
    .data(meta.goodMax <= domainMax ? [meta.goodMax] : [])
    .join("line")
    .attr("class", "route-good-limit")
    .attr("y1", 0)
    .attr("y2", plotH)
    .attr("stroke", HEALTH_FILL.good)
    .attr("stroke-dasharray", "3 3")
    .transition()
    .duration(260)
    .attr("x1", (v) => x(v))
    .attr("x2", (v) => x(v));
}

export function PerformanceD3Secondary({
  metric,
  healthStack,
  routeRows,
}: {
  metric: VitalMetricName;
  healthStack: readonly HealthStackDatum[];
  routeRows: readonly PathPerformanceRow[];
}) {
  const stackSvgRef = useRef<SVGSVGElement>(null);
  const routeSvgRef = useRef<SVGSVGElement>(null);
  const [hoveredMetric, setHoveredMetric] = useState<HealthStackDatum | null>(null);
  const [hoveredRoute, setHoveredRoute] = useState<PathPerformanceRow | null>(null);

  useEffect(() => {
    const svg = stackSvgRef.current;
    if (!svg) return;
    renderHealthStackChart(svg, healthStack, setHoveredMetric);
  }, [healthStack]);

  useEffect(() => {
    const svg = routeSvgRef.current;
    if (!svg) return;
    renderRouteBreakdownChart(svg, routeRows, metric, setHoveredRoute);
  }, [routeRows, metric]);

  const pctFmt = (v: number) =>
    new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(v);

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className="border border-line bg-bg p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="font-serif text-lg">Distribución Core Web Vitals</h3>
            <p className="mt-0.5 text-xs text-muted">
              Proporción de muestras Bueno, Mejorable y Deficiente en el rango.
            </p>
          </div>
          <p className="text-[11px] text-muted tabular-nums" aria-live="polite">
            {hoveredMetric
              ? `${hoveredMetric.metric}: ${pctFmt(hoveredMetric.good)} % bueno · ${hoveredMetric.samples} muestras`
              : "Pasa el puntero sobre una barra"}
          </p>
        </div>
        <svg
          ref={stackSvgRef}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Gráfico D3 de barras apiladas con el porcentaje de muestras Bueno, Mejorable y Deficiente para LCP, INP, CLS, TTFB y FCP"
          className="mt-4 h-auto w-full"
        />
      </div>

      <div className="border border-line bg-bg p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="font-serif text-lg">Desglose por ruta · {metric} (p75)</h3>
            <p className="mt-0.5 text-xs text-muted">
              Páginas con más mediciones dentro del período seleccionado.
            </p>
          </div>
          <p className="text-[11px] text-muted tabular-nums" aria-live="polite">
            {hoveredRoute
              ? `${hoveredRoute.path}: ${formatVitalValue(metric, hoveredRoute.p75)} (${HEALTH_LABELS[hoveredRoute.health]})`
              : `${routeRows.length} rutas medidas`}
          </p>
        </div>
        <div className="relative mt-4">
          <svg
            ref={routeSvgRef}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role="img"
            aria-label={`Gráfico D3 de comparación de ${metric} p75 por ruta del sitio`}
            className="h-auto w-full"
          />
          {!routeRows.length ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="border border-line bg-bg/95 px-4 py-2 text-xs text-muted">
                Sin muestras de {metric} por ruta en este intervalo.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
