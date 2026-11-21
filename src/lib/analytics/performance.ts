import { percentile } from "./shared";

export const VITAL_METRICS = ["LCP", "INP", "CLS", "TTFB", "FCP"] as const;
export type VitalMetricName = (typeof VITAL_METRICS)[number];

export type VitalHealth = "good" | "needs-improvement" | "poor";

export type VitalMetricMeta = {
  id: VitalMetricName;
  label: string;
  fullName: string;
  unit: string;
  digits: number;
  goodMax: number;
  poorMin: number;
  suggestedCeiling: number;
  description: string;
};

export const VITAL_META: Record<VitalMetricName, VitalMetricMeta> = {
  LCP: {
    id: "LCP",
    label: "LCP",
    fullName: "Largest Contentful Paint",
    unit: "ms",
    digits: 0,
    goodMax: 2500,
    poorMin: 4000,
    suggestedCeiling: 4800,
    description: "Tiempo hasta renderizar el bloque principal visible",
  },
  INP: {
    id: "INP",
    label: "INP",
    fullName: "Interaction to Next Paint",
    unit: "ms",
    digits: 0,
    goodMax: 200,
    poorMin: 500,
    suggestedCeiling: 650,
    description: "Latencia visual tras una interacción del usuario",
  },
  CLS: {
    id: "CLS",
    label: "CLS",
    fullName: "Cumulative Layout Shift",
    unit: "",
    digits: 3,
    goodMax: 0.1,
    poorMin: 0.25,
    suggestedCeiling: 0.35,
    description: "Desplazamiento acumulado inesperado del diseño",
  },
  TTFB: {
    id: "TTFB",
    label: "TTFB",
    fullName: "Time to First Byte",
    unit: "ms",
    digits: 0,
    goodMax: 800,
    poorMin: 1800,
    suggestedCeiling: 2200,
    description: "Tiempo hasta recibir el primer byte del servidor",
  },
  FCP: {
    id: "FCP",
    label: "FCP",
    fullName: "First Contentful Paint",
    unit: "ms",
    digits: 0,
    goodMax: 1800,
    poorMin: 3000,
    suggestedCeiling: 3600,
    description: "Tiempo hasta el primer contenido pintado en pantalla",
  },
};

export type PerformanceSample = {
  day: string;
  metric: VitalMetricName;
  value: number;
  path: string;
  device: string;
};

export type DailyErrorPoint = {
  day: string;
  count: number;
};

export type DailyPerformancePoint = {
  day: string;
  p50: number | null;
  p75: number | null;
  p95: number | null;
  samples: number;
  good: number;
  needsImprovement: number;
  poor: number;
  errors: number;
};

export type MetricSummary = {
  metric: VitalMetricName;
  p50: number | null;
  p75: number | null;
  p95: number | null;
  samples: number;
  good: number;
  needsImprovement: number;
  poor: number;
  goodPct: number;
  needsPct: number;
  poorPct: number;
  health: VitalHealth | null;
};

export type PathPerformanceRow = {
  path: string;
  p50: number;
  p75: number;
  samples: number;
  health: VitalHealth;
  goodPct: number;
};

const VALID_METRICS = new Set<string>(VITAL_METRICS);

export function isVitalMetric(value: string): value is VitalMetricName {
  return VALID_METRICS.has(value);
}

/** Clasifica un valor según los umbrales oficiales de Google Core Web Vitals. */
export function classifyVitalValue(metric: VitalMetricName, value: number): VitalHealth {
  const { goodMax, poorMin } = VITAL_META[metric];
  if (value <= goodMax) return "good";
  if (value <= poorMin) return "needs-improvement";
  return "poor";
}

export const HEALTH_LABELS: Record<VitalHealth, string> = {
  good: "Bueno",
  "needs-improvement": "Mejorable",
  poor: "Deficiente",
};

const deviceTranslations: Record<string, string> = {
  desktop: "Escritorio",
  mobile: "Móvil",
  tablet: "Tablet",
  unknown: "Otros",
};

export function translateDeviceLabel(device: string): string {
  const normalized = device.trim().toLowerCase();
  return deviceTranslations[normalized] ?? (device.trim() || "Otros");
}

export function formatVitalValue(metric: VitalMetricName, value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const meta = VITAL_META[metric];
  const formatted = new Intl.NumberFormat("es-CL", {
    minimumFractionDigits: meta.digits,
    maximumFractionDigits: meta.digits,
  }).format(value);
  return meta.unit ? `${formatted} ${meta.unit}` : formatted;
}

export function filterPerformanceSamples(
  samples: readonly PerformanceSample[],
  filters: {
    metric?: VitalMetricName;
    fromDay?: string;
    toDay?: string;
    device?: string;
  },
): PerformanceSample[] {
  const { metric, fromDay, toDay, device } = filters;
  const activeDevice = device && device !== "all" ? device : undefined;
  return samples.filter((sample) => {
    if (metric && sample.metric !== metric) return false;
    if (fromDay && sample.day < fromDay) return false;
    if (toDay && sample.day > toDay) return false;
    if (activeDevice && sample.device !== activeDevice) return false;
    return true;
  });
}

function countHealth(metric: VitalMetricName, values: readonly number[]) {
  let good = 0;
  let needsImprovement = 0;
  let poor = 0;
  for (const value of values) {
    const status = classifyVitalValue(metric, value);
    if (status === "good") good += 1;
    else if (status === "needs-improvement") needsImprovement += 1;
    else poor += 1;
  }
  return { good, needsImprovement, poor };
}

export function summarizeMetricRange(
  samples: readonly PerformanceSample[],
  metric: VitalMetricName,
): MetricSummary {
  const values = samples.filter((sample) => sample.metric === metric).map((sample) => sample.value);
  const total = values.length;
  const p50 = percentile(values, 0.5);
  const p75 = percentile(values, 0.75);
  const p95 = percentile(values, 0.95);
  const counts = countHealth(metric, values);
  const pct = (part: number) => (total ? (part / total) * 100 : 0);
  return {
    metric,
    p50,
    p75,
    p95,
    samples: total,
    ...counts,
    goodPct: pct(counts.good),
    needsPct: pct(counts.needsImprovement),
    poorPct: pct(counts.poor),
    health: p75 === null ? null : classifyVitalValue(metric, p75),
  };
}

export function buildDailyPerformanceSeries(
  samples: readonly PerformanceSample[],
  dayKeys: readonly string[],
  metric: VitalMetricName,
  errorsByDay: readonly DailyErrorPoint[] = [],
  fromDay?: string,
  toDay?: string,
): DailyPerformancePoint[] {
  const filteredDays = dayKeys.filter((day) => {
    if (fromDay && day < fromDay) return false;
    if (toDay && day > toDay) return false;
    return true;
  });
  const valuesByDay = new Map<string, number[]>();
  for (const sample of samples) {
    if (sample.metric !== metric) continue;
    const list = valuesByDay.get(sample.day) ?? [];
    list.push(sample.value);
    valuesByDay.set(sample.day, list);
  }
  const errorMap = new Map(errorsByDay.map((entry) => [entry.day, entry.count]));
  return filteredDays.map((day) => {
    const values = valuesByDay.get(day) ?? [];
    const counts = countHealth(metric, values);
    return {
      day,
      p50: percentile(values, 0.5),
      p75: percentile(values, 0.75),
      p95: percentile(values, 0.95),
      samples: values.length,
      ...counts,
      errors: errorMap.get(day) ?? 0,
    };
  });
}

export function summarizePerformanceByPath(
  samples: readonly PerformanceSample[],
  metric: VitalMetricName,
  limit = 7,
): PathPerformanceRow[] {
  const byPath = new Map<string, number[]>();
  for (const sample of samples) {
    if (sample.metric !== metric) continue;
    const list = byPath.get(sample.path) ?? [];
    list.push(sample.value);
    byPath.set(sample.path, list);
  }
  const rows: PathPerformanceRow[] = [];
  for (const [path, values] of byPath.entries()) {
    const p50 = percentile(values, 0.5) ?? 0;
    const p75 = percentile(values, 0.75) ?? 0;
    const counts = countHealth(metric, values);
    rows.push({
      path,
      p50,
      p75,
      samples: values.length,
      health: classifyVitalValue(metric, p75),
      goodPct: values.length ? (counts.good / values.length) * 100 : 0,
    });
  }
  return rows.sort((a, b) => b.samples - a.samples || b.p75 - a.p75).slice(0, limit);
}

export function filterErrorsInRange(
  errorsByDay: readonly DailyErrorPoint[],
  fromDay?: string,
  toDay?: string,
): number {
  return errorsByDay.reduce((sum, entry) => {
    if (fromDay && entry.day < fromDay) return sum;
    if (toDay && entry.day > toDay) return sum;
    return sum + entry.count;
  }, 0);
}
