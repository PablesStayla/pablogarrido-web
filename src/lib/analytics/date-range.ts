import { chileDay, chileDayRange } from "@/lib/chile-time";

const DAY_MS = 86_400_000;
const MAX_CUSTOM_SPAN_DAYS = 180;
const PRESET_DAYS = [7, 30, 90] as const;

export type AnalyticsRangeInput = {
  days?: string | number;
  from?: string;
  to?: string;
};

export type ResolvedAnalyticsRange = {
  mode: "preset" | "custom";
  days: number;
  from: string;
  to: string;
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  dayKeys: string[];
};

const santiagoPartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Santiago",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Valida que una cadena tenga formato calendario YYYY-MM-DD real. */
export function isIsoDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Suma o resta días calendario sobre una fecha YYYY-MM-DD. */
export function addIsoDays(isoDay: string, delta: number): string {
  const date = new Date(`${isoDay}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/** Diferencia inclusiva en días entre dos fechas YYYY-MM-DD. */
export function diffIsoDaysInclusive(from: string, to: string): number {
  const fromUtc = Date.parse(`${from}T12:00:00.000Z`);
  const toUtc = Date.parse(`${to}T12:00:00.000Z`);
  return Math.round((toUtc - fromUtc) / DAY_MS) + 1;
}

function readSantiagoLocalAsUtcMs(timestampMs: number): number {
  const parts = santiagoPartsFormatter.formatToParts(timestampMs);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return Date.UTC(
    pick("year"),
    pick("month") - 1,
    pick("day"),
    pick("hour"),
    pick("minute"),
    pick("second"),
  );
}

/** Devuelve el timestamp UTC exacto de las 00:00:00 en America/Santiago. */
export function chileMidnightMs(isoDay: string): number {
  const [year, month, day] = isoDay.split("-").map(Number);
  const targetLocalAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  let candidate = targetLocalAsUtc + 4 * 3_600_000;
  for (let step = 0; step < 3; step++) {
    const actualLocalAsUtc = readSantiagoLocalAsUtcMs(candidate);
    const delta = targetLocalAsUtc - actualLocalAsUtc;
    if (delta === 0) break;
    candidate += delta;
  }
  return candidate;
}

function minIsoDay(a: string, b: string): string {
  if (a < b) return a;
  return b;
}

function resolveCustomBounds(
  rawFrom: string,
  rawTo: string,
  now: number,
  maxDays: number,
): ResolvedAnalyticsRange {
  const orderedFrom = rawFrom <= rawTo ? rawFrom : rawTo;
  const orderedTo = rawFrom <= rawTo ? rawTo : rawFrom;
  const today = chileDay(now);
  const to = minIsoDay(orderedTo, today);
  let from = minIsoDay(orderedFrom, to);
  if (diffIsoDaysInclusive(from, to) > maxDays) {
    from = addIsoDays(to, -(maxDays - 1));
  }
  const startMs = chileMidnightMs(from);
  const endMs = to === today ? now : chileMidnightMs(addIsoDays(to, 1));
  const safeEnd = Math.max(startMs + 1, endMs);
  const dayKeys = chileDayRange(startMs, safeEnd - 1, maxDays + 1);
  const span = safeEnd - startMs;
  return {
    mode: "custom",
    days: dayKeys.length,
    from,
    to,
    startMs,
    endMs: safeEnd,
    prevStartMs: startMs - span,
    prevEndMs: startMs,
    dayKeys,
  };
}

/**
 * Resuelve la ventana de consulta para analítica desde un preset (`7 | 30 | 90` días)
 * o desde un rango personalizado `from`/`to` (`YYYY-MM-DD` en America/Santiago).
 */
export function resolveAnalyticsRange(
  input: number | AnalyticsRangeInput = 30,
  now = Date.now(),
  maxCustomDays = MAX_CUSTOM_SPAN_DAYS,
): ResolvedAnalyticsRange {
  if (typeof input === "object" && input.from && input.to) {
    const from = input.from.trim();
    const to = input.to.trim();
    if (isIsoDay(from) && isIsoDay(to)) {
      return resolveCustomBounds(from, to, now, maxCustomDays);
    }
  }

  const rawDays = typeof input === "number" ? input : Number(input.days ?? 30);
  const days =
    typeof input === "number"
      ? Math.max(1, Math.min(maxCustomDays, Math.round(rawDays || 30)))
      : PRESET_DAYS.includes(rawDays as (typeof PRESET_DAYS)[number])
        ? rawDays
        : 30;

  const startMs = now - days * DAY_MS;
  const endMs = now;
  const dayKeys = chileDayRange(startMs, endMs, maxCustomDays + 10);
  return {
    mode: "preset",
    days,
    from: dayKeys[0] ?? chileDay(startMs),
    to: dayKeys.at(-1) ?? chileDay(endMs),
    startMs,
    endMs,
    prevStartMs: startMs - days * DAY_MS,
    prevEndMs: startMs,
    dayKeys,
  };
}
