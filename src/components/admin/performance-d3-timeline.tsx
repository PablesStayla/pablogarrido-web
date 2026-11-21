"use client";

import * as d3 from "d3";
import { useEffect, useRef, useState } from "react";
import {
  classifyVitalValue,
  type DailyPerformancePoint,
  formatVitalValue,
  HEALTH_LABELS,
  VITAL_META,
  type VitalHealth,
  type VitalMetricName,
} from "@/lib/analytics/performance";
import {
  computeTimelineDomainMax,
  formatAxisDay,
  formatAxisMetricValue,
  parseDayMiddayUtc,
} from "@/lib/analytics/performance-d3";

type TimelineProps = {
  metric: VitalMetricName;
  series: DailyPerformancePoint[];
  fullSeries: DailyPerformancePoint[];
  fromDay: string;
  toDay: string;
  onBrushRange: (nextFrom: string, nextTo: string) => void;
};

const WIDTH = 780;
const HEIGHT = 264;
const MARGIN = { top: 18, right: 20, bottom: 32, left: 52 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;

const BRUSH_HEIGHT = 56;
const BRUSH_MARGIN = { top: 6, right: 20, bottom: 20, left: 52 };
const BRUSH_PLOT_H = BRUSH_HEIGHT - BRUSH_MARGIN.top - BRUSH_MARGIN.bottom;

const HEALTH_COLOR: Record<VitalHealth, string> = {
  good: "var(--color-cwv-good)",
  "needs-improvement": "var(--color-cwv-warn)",
  poor: "var(--color-cwv-poor)",
};

const shortDayFmt = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatDayTooltip(isoDay: string): string {
  return shortDayFmt.format(parseDayMiddayUtc(isoDay));
}

type TimelineRoot = d3.Selection<SVGGElement, unknown, SVGSVGElement, unknown>;

function drawThresholdBands(
  root: TimelineRoot,
  y: d3.ScaleLinear<number, number>,
  metric: VitalMetricName,
  domainMax: number,
) {
  const meta = VITAL_META[metric];
  const bands = [
    { from: 0, to: Math.min(meta.goodMax, domainMax), color: HEALTH_COLOR.good, opacity: 0.06 },
    {
      from: Math.min(meta.goodMax, domainMax),
      to: Math.min(meta.poorMin, domainMax),
      color: HEALTH_COLOR["needs-improvement"],
      opacity: 0.055,
    },
    {
      from: Math.min(meta.poorMin, domainMax),
      to: domainMax,
      color: HEALTH_COLOR.poor,
      opacity: 0.055,
    },
  ].filter((band) => band.to > band.from);

  root
    .selectAll<SVGRectElement, (typeof bands)[number]>("rect.cwv-band")
    .data(bands)
    .join("rect")
    .attr("class", "cwv-band")
    .attr("x", 0)
    .attr("width", PLOT_W)
    .attr("y", (d) => y(d.to))
    .attr("height", (d) => Math.max(0, y(d.from) - y(d.to)))
    .attr("fill", (d) => d.color)
    .attr("fill-opacity", (d) => d.opacity);

  const guides = [
    {
      value: meta.goodMax,
      label: `Bueno ≤ ${formatVitalValue(metric, meta.goodMax)}`,
      color: HEALTH_COLOR.good,
    },
    {
      value: meta.poorMin,
      label: `Crítico > ${formatVitalValue(metric, meta.poorMin)}`,
      color: HEALTH_COLOR.poor,
    },
  ].filter((g) => g.value <= domainMax);

  const guideGroup = root
    .selectAll<SVGGElement, (typeof guides)[number]>("g.cwv-guide")
    .data(guides)
    .join("g")
    .attr("class", "cwv-guide");

  guideGroup.selectAll("*").remove();
  guideGroup
    .append("line")
    .attr("x1", 0)
    .attr("x2", PLOT_W)
    .attr("y1", (d) => y(d.value))
    .attr("y2", (d) => y(d.value))
    .attr("stroke", (d) => d.color)
    .attr("stroke-opacity", 0.55)
    .attr("stroke-width", 1)
    .attr("stroke-dasharray", "3 4");

  guideGroup
    .append("text")
    .attr("x", PLOT_W - 4)
    .attr("y", (d) => y(d.value) - 4)
    .attr("text-anchor", "end")
    .attr("font-size", 9)
    .attr("fill", (d) => d.color)
    .text((d) => d.label);
}

function drawAxes(
  root: TimelineRoot,
  x: d3.ScaleTime<number, number>,
  y: d3.ScaleLinear<number, number>,
  metric: VitalMetricName,
  dayCount: number,
) {
  const yAxis = d3
    .axisLeft(y)
    .ticks(4)
    .tickSize(-PLOT_W)
    .tickFormat((val) => formatAxisMetricValue(metric, Number(val)));

  const yGroup = root
    .selectAll<SVGGElement, unknown>("g.y-axis")
    .data<unknown>([0])
    .join("g")
    .attr("class", "y-axis");
  yGroup.transition().duration(260).call(yAxis);
  yGroup.select(".domain").remove();
  yGroup.selectAll("line").attr("stroke", "var(--color-line)").attr("stroke-dasharray", "2 4");
  yGroup.selectAll("text").attr("fill", "var(--color-muted)").attr("font-size", 10);

  const tickCount = Math.min(Math.max(2, dayCount), 6);
  const xAxis = d3
    .axisBottom(x)
    .ticks(tickCount)
    .tickFormat((value) => formatAxisDay(value as Date));

  const xGroup = root
    .selectAll<SVGGElement, unknown>("g.x-axis")
    .data<unknown>([0])
    .join("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0,${PLOT_H})`);
  xGroup.transition().duration(260).call(xAxis);
  xGroup.select(".domain").attr("stroke", "var(--color-line)");
  xGroup.selectAll("line").attr("stroke", "var(--color-line)");
  xGroup.selectAll("text").attr("fill", "var(--color-muted)").attr("font-size", 10);
}

function drawLinesAndPoints(
  root: TimelineRoot,
  series: readonly DailyPerformancePoint[],
  x: d3.ScaleTime<number, number>,
  y: d3.ScaleLinear<number, number>,
  metric: VitalMetricName,
) {
  const withData = series.filter((point) => point.p75 !== null);

  const areaGen = d3
    .area<DailyPerformancePoint>()
    .defined((d) => d.p50 !== null && d.p95 !== null)
    .x((d) => x(parseDayMiddayUtc(d.day)))
    .y0((d) => y(d.p50 ?? 0))
    .y1((d) => y(d.p95 ?? 0))
    .curve(d3.curveMonotoneX);

  const p75Gen = d3
    .line<DailyPerformancePoint>()
    .defined((d) => d.p75 !== null)
    .x((d) => x(parseDayMiddayUtc(d.day)))
    .y((d) => y(d.p75 ?? 0))
    .curve(d3.curveMonotoneX);

  const p50Gen = d3
    .line<DailyPerformancePoint>()
    .defined((d) => d.p50 !== null)
    .x((d) => x(parseDayMiddayUtc(d.day)))
    .y((d) => y(d.p50 ?? 0))
    .curve(d3.curveMonotoneX);

  root
    .selectAll<SVGPathElement, DailyPerformancePoint[]>("path.cwv-band-area")
    .data([series])
    .join("path")
    .attr("class", "cwv-band-area")
    .attr("fill", "var(--color-accent)")
    .attr("fill-opacity", 0.14)
    .transition()
    .duration(280)
    .attr("d", areaGen(series) ?? "");

  root
    .selectAll<SVGPathElement, DailyPerformancePoint[]>("path.cwv-p50-line")
    .data([series])
    .join("path")
    .attr("class", "cwv-p50-line")
    .attr("fill", "none")
    .attr("stroke", "var(--color-muted)")
    .attr("stroke-width", 1.4)
    .attr("stroke-dasharray", "4 4")
    .transition()
    .duration(280)
    .attr("d", p50Gen(series) ?? "");

  root
    .selectAll<SVGPathElement, DailyPerformancePoint[]>("path.cwv-p75-line")
    .data([series])
    .join("path")
    .attr("class", "cwv-p75-line")
    .attr("fill", "none")
    .attr("stroke", "var(--color-accent)")
    .attr("stroke-width", 2.2)
    .attr("stroke-linecap", "round")
    .transition()
    .duration(280)
    .attr("d", p75Gen(series) ?? "");

  root
    .selectAll<SVGCircleElement, DailyPerformancePoint>("circle.cwv-dot")
    .data(withData, (d) => d.day)
    .join("circle")
    .attr("class", "cwv-dot")
    .attr("stroke", "var(--color-bg)")
    .attr("stroke-width", 1.5)
    .transition()
    .duration(280)
    .attr("cx", (d) => x(parseDayMiddayUtc(d.day)))
    .attr("cy", (d) => y(d.p75 ?? 0))
    .attr("r", (d) => (d.samples >= 10 ? 4.2 : 3.2))
    .attr("fill", (d) => HEALTH_COLOR[classifyVitalValue(metric, d.p75 ?? 0)]);

  const errorDays = series.filter((point) => point.errors > 0);
  const maxErrors = Math.max(1, d3.max(errorDays, (d) => d.errors) ?? 1);
  root
    .selectAll<SVGRectElement, DailyPerformancePoint>("rect.cwv-error-bar")
    .data(errorDays, (d) => d.day)
    .join("rect")
    .attr("class", "cwv-error-bar")
    .attr("width", 4)
    .attr("fill", HEALTH_COLOR.poor)
    .attr("fill-opacity", 0.7)
    .transition()
    .duration(240)
    .attr("x", (d) => x(parseDayMiddayUtc(d.day)) - 2)
    .attr("height", (d) => Math.max(4, (d.errors / maxErrors) * 20))
    .attr("y", (d) => PLOT_H - Math.max(4, (d.errors / maxErrors) * 20));
}

function attachPointerInteraction(
  root: TimelineRoot,
  series: readonly DailyPerformancePoint[],
  x: d3.ScaleTime<number, number>,
  y: d3.ScaleLinear<number, number>,
  onHover: (point: DailyPerformancePoint | null) => void,
) {
  const crosshair = root
    .selectAll<SVGLineElement, number>("line.cwv-crosshair")
    .data([0])
    .join("line")
    .attr("class", "cwv-crosshair")
    .attr("y1", 0)
    .attr("y2", PLOT_H)
    .attr("stroke", "var(--color-ink)")
    .attr("stroke-opacity", 0.35)
    .attr("stroke-dasharray", "2 3")
    .style("opacity", 0);

  const focusDot = root
    .selectAll<SVGCircleElement, number>("circle.cwv-focus-dot")
    .data([0])
    .join("circle")
    .attr("class", "cwv-focus-dot")
    .attr("r", 5.5)
    .attr("fill", "none")
    .attr("stroke", "var(--color-ink)")
    .attr("stroke-width", 1.8)
    .style("opacity", 0);

  const bisect = d3.bisector<DailyPerformancePoint, Date>((d) => parseDayMiddayUtc(d.day)).center;

  root
    .selectAll<SVGRectElement, number>("rect.cwv-hit-area")
    .data([0])
    .join("rect")
    .attr("class", "cwv-hit-area")
    .attr("width", PLOT_W)
    .attr("height", PLOT_H)
    .attr("fill", "transparent")
    .on("mousemove", (event) => {
      if (!series.length) return;
      const [mx] = d3.pointer(event);
      const hoveredDate = x.invert(mx);
      const index = Math.max(0, Math.min(series.length - 1, bisect(series, hoveredDate)));
      const point = series[index];
      if (!point) return;
      const px = x(parseDayMiddayUtc(point.day));
      crosshair.attr("x1", px).attr("x2", px).style("opacity", 1);
      if (point.p75 !== null) {
        focusDot.attr("cx", px).attr("cy", y(point.p75)).style("opacity", 1);
      } else {
        focusDot.style("opacity", 0);
      }
      onHover(point);
    })
    .on("mouseleave", () => {
      crosshair.style("opacity", 0);
      focusDot.style("opacity", 0);
      onHover(null);
    });
}

function renderBrushTimeline(
  svg: SVGSVGElement,
  fullSeries: readonly DailyPerformancePoint[],
  metric: VitalMetricName,
  fromDay: string,
  toDay: string,
  onBrushRange: (nextFrom: string, nextTo: string) => void,
) {
  const root = d3
    .select(svg)
    .selectAll<SVGGElement, unknown>("g.brush-root")
    .data<unknown>([0])
    .join("g")
    .attr("class", "brush-root")
    .attr("transform", `translate(${BRUSH_MARGIN.left},${BRUSH_MARGIN.top})`);

  if (!fullSeries.length) {
    root.selectAll("*").remove();
    return;
  }

  const dates = fullSeries.map((point) => parseDayMiddayUtc(point.day));
  const firstDate = dates[0];
  const lastDate = dates.at(-1) ?? firstDate;
  const x = d3.scaleTime().domain([firstDate, lastDate]).range([0, PLOT_W]);
  const domainMax = computeTimelineDomainMax(fullSeries, metric);
  const y = d3.scaleLinear().domain([0, domainMax]).range([BRUSH_PLOT_H, 0]);

  const miniArea = d3
    .area<DailyPerformancePoint>()
    .defined((d) => d.p75 !== null)
    .x((d) => x(parseDayMiddayUtc(d.day)))
    .y0(BRUSH_PLOT_H)
    .y1((d) => y(d.p75 ?? 0))
    .curve(d3.curveMonotoneX);

  root
    .selectAll<SVGPathElement, readonly DailyPerformancePoint[]>("path.brush-area")
    .data([fullSeries])
    .join("path")
    .attr("class", "brush-area")
    .attr("fill", "var(--color-accent)")
    .attr("fill-opacity", 0.22)
    .attr("stroke", "var(--color-accent)")
    .attr("stroke-width", 1.2)
    .attr("d", miniArea(fullSeries) ?? "");

  const xAxis = d3
    .axisBottom(x)
    .ticks(Math.min(5, Math.max(2, fullSeries.length)))
    .tickFormat((value) => formatAxisDay(value as Date));
  const axisG = root
    .selectAll<SVGGElement, unknown>("g.brush-axis")
    .data<unknown>([0])
    .join("g")
    .attr("class", "brush-axis")
    .attr("transform", `translate(0,${BRUSH_PLOT_H})`);
  axisG.call(xAxis);
  axisG.select(".domain").attr("stroke", "var(--color-line)");
  axisG.selectAll("line").attr("stroke", "var(--color-line)");
  axisG.selectAll("text").attr("fill", "var(--color-muted)").attr("font-size", 9);

  const bisect = d3.bisector<DailyPerformancePoint, Date>((d) => parseDayMiddayUtc(d.day)).center;
  const brush = d3
    .brushX<unknown>()
    .extent([
      [0, 0],
      [PLOT_W, BRUSH_PLOT_H],
    ])
    .on("end", (event: d3.D3BrushEvent<unknown>) => {
      if (!event.sourceEvent) return;
      if (!event.selection) {
        onBrushRange(fullSeries[0].day, fullSeries.at(-1)?.day ?? fullSeries[0].day);
        return;
      }
      const [x0, x1] = event.selection as [number, number];
      const startIdx = Math.max(
        0,
        Math.min(fullSeries.length - 1, bisect(fullSeries, x.invert(x0))),
      );
      const endIdx = Math.max(
        startIdx,
        Math.min(fullSeries.length - 1, bisect(fullSeries, x.invert(x1))),
      );
      onBrushRange(fullSeries[startIdx].day, fullSeries[endIdx].day);
    });

  const brushGroup = root
    .selectAll<SVGGElement, unknown>("g.d3-brush")
    .data<unknown>([0])
    .join("g")
    .attr("class", "d3-brush");

  brushGroup.call(brush);
  brushGroup
    .selectAll(".selection")
    .attr("fill", "var(--color-accent)")
    .attr("fill-opacity", 0.16)
    .attr("stroke", "var(--color-accent)")
    .attr("stroke-width", 1);

  if (fullSeries.length > 1) {
    const startSel = Math.max(0, x(parseDayMiddayUtc(fromDay)));
    const endSel = Math.min(PLOT_W, x(parseDayMiddayUtc(toDay)));
    if (endSel > startSel) {
      brushGroup.call(brush.move, [startSel, endSel]);
    }
  }
}

export function PerformanceD3Timeline({
  metric,
  series,
  fullSeries,
  fromDay,
  toDay,
  onBrushRange,
}: TimelineProps) {
  const mainSvgRef = useRef<SVGSVGElement>(null);
  const brushSvgRef = useRef<SVGSVGElement>(null);
  const [hovered, setHovered] = useState<DailyPerformancePoint | null>(null);

  const hasSamples = series.some((point) => point.samples > 0);
  const latestWithData = [...series].reverse().find((point) => point.p75 !== null) ?? null;
  const activePoint = hovered ?? latestWithData;

  useEffect(() => {
    const svg = mainSvgRef.current;
    if (!svg || !series.length) return;

    const dates = series.map((point) => parseDayMiddayUtc(point.day));
    const firstDate = dates[0];
    const lastDate = dates.at(-1) ?? firstDate;
    const xDomain: [Date, Date] =
      firstDate.getTime() === lastDate.getTime()
        ? [new Date(firstDate.getTime() - 43_200_000), new Date(lastDate.getTime() + 43_200_000)]
        : [firstDate, lastDate];

    const domainMax = computeTimelineDomainMax(series, metric);
    const x = d3.scaleTime().domain(xDomain).range([0, PLOT_W]);
    const y = d3.scaleLinear().domain([0, domainMax]).range([PLOT_H, 0]);

    const root: TimelineRoot = d3
      .select(svg)
      .selectAll<SVGGElement, unknown>("g.timeline-root")
      .data<unknown>([0])
      .join("g")
      .attr("class", "timeline-root")
      .attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

    drawThresholdBands(root, y, metric, domainMax);
    drawAxes(root, x, y, metric, series.length);
    drawLinesAndPoints(root, series, x, y, metric);
    attachPointerInteraction(root, series, x, y, setHovered);
  }, [metric, series]);

  useEffect(() => {
    const svg = brushSvgRef.current;
    if (!svg) return;
    renderBrushTimeline(svg, fullSeries, metric, fromDay, toDay, onBrushRange);
  }, [fullSeries, metric, fromDay, toDay, onBrushRange]);

  const meta = VITAL_META[metric];

  return (
    <div className="mt-6 border border-line bg-bg p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
        <div>
          <h3 className="font-serif text-lg">
            Evolución diaria de {meta.label} <span className="text-muted">· {meta.fullName}</span>
          </h3>
          <p className="mt-1 text-xs text-muted">{meta.description}</p>
        </div>

        <div className="min-h-10 text-right text-xs tabular-nums" aria-live="polite">
          {activePoint ? (
            <div className="space-y-0.5">
              <p className="font-medium text-ink">
                {formatDayTooltip(activePoint.day)} · p75{" "}
                <span className="text-accent">{formatVitalValue(metric, activePoint.p75)}</span>
                {activePoint.p75 !== null
                  ? ` (${HEALTH_LABELS[classifyVitalValue(metric, activePoint.p75)]})`
                  : ""}
              </p>
              <p className="text-[11px] text-muted">
                p50 {formatVitalValue(metric, activePoint.p50)} · p95{" "}
                {formatVitalValue(metric, activePoint.p95)} · {activePoint.samples} muestras
                {activePoint.errors > 0 ? ` · ${activePoint.errors} errores` : ""}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-muted">Sin mediciones en este rango de fechas</p>
          )}
        </div>
      </div>

      <div className="relative mt-4">
        <svg
          ref={mainSvgRef}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`Gráfico D3 de tendencia diaria para ${meta.label} entre ${fromDay} y ${toDay}`}
          className="h-auto w-full overflow-visible"
        />
        {!hasSamples ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="border border-line bg-bg/95 px-4 py-2 text-xs text-muted">
              Todavía no hay mediciones de {meta.label} entre {fromDay} y {toDay}.
            </p>
          </div>
        ) : null}
      </div>

      {fullSeries.length > 1 ? (
        <div className="mt-3 border-t border-line pt-3">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted">
            <span>Selector temporal D3 (arrastra sobre el período para acotar fechas)</span>
            <span className="tabular-nums">
              {fromDay} → {toDay}
            </span>
          </div>
          <svg
            ref={brushSvgRef}
            viewBox={`0 0 ${WIDTH} ${BRUSH_HEIGHT}`}
            role="img"
            aria-label={`Selector de intervalo de fechas D3 para ${meta.label}`}
            className="h-auto w-full touch-none"
          />
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-0.5 w-4 bg-accent" /> p75 (objetivo)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-0.5 w-4 border-t border-dashed border-muted"
          />{" "}
          p50 (mediana)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-3 bg-accent/20" /> Banda p50–p95
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-2 bg-[var(--color-cwv-good)]" />{" "}
          Bueno
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-2 bg-[var(--color-cwv-warn)]" />{" "}
          Mejorable
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-2 bg-[var(--color-cwv-poor)]" />{" "}
          Deficiente
        </span>
      </div>
    </div>
  );
}
