import { chileDay, chileLocalToDate } from "@/lib/chile-time";

export const DEFAULT_ANALYTICS_DAYS = 30;
export const MAX_ANALYTICS_RANGE_DAYS = 366;

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const labelFormatter = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export type AnalyticsDateWindow = {
  /** Día inicial inclusivo en America/Santiago (YYYY-MM-DD). */
  from: string;
  /** Día final inclusivo en America/Santiago (YYYY-MM-DD). */
  to: string;
  /** Instante UTC inclusivo (ms) correspondiente a las 00:00 de `from` en Chile. */
  start: number;
  /** Instante UTC exclusivo (ms) correspondiente a las 00:00 del día siguiente a `to`. */
  end: number;
  /** Número de días calendario inclusivos dentro del rango. */
  days: number;
  /** Verdadero cuando el período difiere de la ventana por defecto de 30 días. */
  isCustom: boolean;
};

export type AnalyticsDateValidationError = "invalid_format" | "inverted_range" | "range_too_large";

export type AnalyticsDateValidation =
  | { ok: true; from: string; to: string; days: number }
  | { ok: false; code: AnalyticsDateValidationError; message: string };

/** Valida que `value` tenga formato YYYY-MM-DD y represente una fecha real del calendario. */
export function isValidIsoDay(value: string): boolean {
  if (!ISO_DAY_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}

/** Desplaza una fecha calendario YYYY-MM-DD en `deltaDays` días sin deriva por DST. */
export function shiftIsoDay(isoDay: string, deltaDays: number): string {
  const [year, month, day] = isoDay.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return utc.toISOString().slice(0, 10);
}

/** Calcula la cantidad inclusiva de días entre dos fechas YYYY-MM-DD válidas. */
export function diffIsoDaysInclusive(from: string, to: string): number {
  const fromUtc = Date.parse(`${from}T00:00:00Z`);
  const toUtc = Date.parse(`${to}T00:00:00Z`);
  return Math.round((toUtc - fromUtc) / DAY_MS) + 1;
}

/** Convierte un día chileno YYYY-MM-DD a su inicio exacto (00:00 hora local) en ms UTC. */
export function chileDayStartMs(isoDay: string): number {
  const converted = chileLocalToDate(`${isoDay}T00:00:00`);
  if (!converted) {
    throw new Error(`Fecha inválida para America/Santiago: ${isoDay}`);
  }
  return converted.getTime();
}

/** Formatea una fecha YYYY-MM-DD en español de Chile sin desfase horario. */
export function formatChileDayLabel(isoDay: string): string {
  if (!isValidIsoDay(isoDay)) return isoDay;
  return labelFormatter.format(new Date(`${isoDay}T12:00:00Z`));
}

function areValidBounds(from: string, to: string): boolean {
  return isValidIsoDay(from) && isValidIsoDay(to);
}

function failValidation(
  code: AnalyticsDateValidationError,
  message: string,
): AnalyticsDateValidation {
  return { ok: false, code, message };
}

/** Valida un rango de fechas personalizado para analítica (cliente y servidor). */
export function validateAnalyticsDateRange(
  from: string,
  to: string,
  maxDays = MAX_ANALYTICS_RANGE_DAYS,
): AnalyticsDateValidation {
  if (!areValidBounds(from, to)) {
    return failValidation("invalid_format", "Ingresa fechas válidas en formato AAAA-MM-DD.");
  }
  if (from > to) {
    return failValidation(
      "inverted_range",
      "La fecha de inicio debe ser anterior o igual a la de término.",
    );
  }
  const days = diffIsoDaysInclusive(from, to);
  if (days > maxDays) {
    return failValidation("range_too_large", `El período máximo permitido es de ${maxDays} días.`);
  }
  return { ok: true, from, to, days };
}

function buildWindow(from: string, to: string, isCustom: boolean): AnalyticsDateWindow {
  const days = diffIsoDaysInclusive(from, to);
  return {
    from,
    to,
    start: chileDayStartMs(from),
    end: chileDayStartMs(shiftIsoDay(to, 1)),
    days,
    isCustom,
  };
}

function buildDefaultWindow(now: number, days = DEFAULT_ANALYTICS_DAYS): AnalyticsDateWindow {
  const to = chileDay(now);
  const from = shiftIsoDay(to, -(days - 1));
  return buildWindow(from, to, days !== DEFAULT_ANALYTICS_DAYS);
}

const limpio = (value: string | undefined): string => value?.trim() ?? "";

/** Entero positivo seguro escrito solo con dígitos; cualquier otra cosa → null. */
function positiveSafeInteger(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

function parseLegacyDays(rawDays: string | undefined): number | null {
  const parsed = positiveSafeInteger(limpio(rawDays));
  return parsed === null ? null : Math.min(parsed, MAX_ANALYTICS_RANGE_DAYS);
}

function fillMissingFrom(to: string): { from: string; to: string } {
  if (!isValidIsoDay(to)) return { from: "", to };
  return { from: shiftIsoDay(to, -(DEFAULT_ANALYTICS_DAYS - 1)), to };
}

function resolvePartialBounds(
  rawFrom: string | undefined,
  rawTo: string | undefined,
  today: string,
): { from: string; to: string } {
  const from = limpio(rawFrom);
  const to = limpio(rawTo);
  if (from && !to) return { from, to: today };
  if (!from && to) return fillMissingFrom(to);
  return { from, to };
}

function resolveCustomRange(
  params: { from?: string; to?: string },
  now: number,
): AnalyticsDateWindow {
  const { from, to } = resolvePartialBounds(params.from, params.to, chileDay(now));
  const checked = validateAnalyticsDateRange(from, to);
  if (checked.ok) return buildWindow(checked.from, checked.to, true);
  if (checked.code === "range_too_large") {
    return buildWindow(shiftIsoDay(to, -(MAX_ANALYTICS_RANGE_DAYS - 1)), to, true);
  }
  return buildDefaultWindow(now);
}

function hasCustomParams(params: { from?: string; to?: string }): boolean {
  return params.from !== undefined || params.to !== undefined;
}

/**
 * Resuelve el rango de fechas de analítica desde los parámetros de consulta.
 * Acepta `from`/`to` (YYYY-MM-DD en America/Santiago) y mantiene compatibilidad
 * con enlaces históricos `?days=N`. Cualquier entrada inválida vuelve a 30 días.
 */
export function resolveAnalyticsDateWindow(
  params: { from?: string; to?: string; days?: string },
  now = Date.now(),
): AnalyticsDateWindow {
  if (hasCustomParams(params)) return resolveCustomRange(params, now);
  const legacyDays = parseLegacyDays(params.days);
  return buildDefaultWindow(now, legacyDays ?? DEFAULT_ANALYTICS_DAYS);
}
