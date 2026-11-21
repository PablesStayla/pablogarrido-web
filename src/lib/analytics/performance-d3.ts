import * as d3 from "d3";
import {
  type DailyPerformancePoint,
  type PerformanceSample,
  summarizeMetricRange,
  VITAL_META,
  VITAL_METRICS,
  type VitalMetricName,
} from "./performance";

export type HealthStackDatum = {
  metric: VitalMetricName;
  samples: number;
  p75: number | null;
  good: number;
  "needs-improvement": number;
  poor: number;
};

const axisDateFmt = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function parseDayMiddayUtc(day: string): Date {
  return new Date(`${day}T12:00:00.000Z`);
}

export function formatAxisDay(date: Date): string {
  return axisDateFmt.format(date);
}

export function formatAxisMetricValue(metric: VitalMetricName, value: number): string {
  if (metric === "CLS") {
    return value.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (value >= 1000) {
    return `${(value / 1000).toLocaleString("es-CL", { maximumFractionDigits: 1 })}k`;
  }
  return `${Math.round(value)}`;
}

export function computeTimelineDomainMax(
  points: readonly DailyPerformancePoint[],
  metric: VitalMetricName,
): number {
  const meta = VITAL_META[metric];
  const observedMax =
    d3.max(points, (point) => Math.max(point.p95 ?? 0, point.p75 ?? 0, point.p50 ?? 0)) ?? 0;
  const ceiling = Math.max(meta.suggestedCeiling, observedMax * 1.15);
  return ceiling;
}

export function buildHealthStackData(samples: readonly PerformanceSample[]): HealthStackDatum[] {
  return VITAL_METRICS.map((metric) => {
    const summary = summarizeMetricRange(samples, metric);
    return {
      metric,
      samples: summary.samples,
      p75: summary.p75,
      good: summary.goodPct,
      "needs-improvement": summary.needsPct,
      poor: summary.poorPct,
    };
  });
}
