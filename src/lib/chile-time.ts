const CHILE_TIME_ZONE = "America/Santiago";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CHILE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-CL", {
  timeZone: CHILE_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

const yearFormatter = new Intl.DateTimeFormat("es-CL", {
  timeZone: CHILE_TIME_ZONE,
  year: "numeric",
});

const inputFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CHILE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const chileDay = (timestamp: number | Date) => dayFormatter.format(timestamp);

export const formatChileDateTime = (value: number | Date) => dateTimeFormatter.format(value);

export const chileYear = (value: number | Date) => yearFormatter.format(value);

/** Desfase de Chile (minutos) en un instante: -180 en verano, -240 en invierno. */
function chileOffsetMinutes(instant: Date): number {
  const parts = inputFormatter.formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
  );
  return (asUtc - instant.getTime()) / 60000;
}

/**
 * Convierte un `<input type="datetime-local">` (hora de pared chilena) al
 * instante UTC correcto, con DST. Devuelve null si el valor está vacío o
 * no tiene el formato esperado.
 */
export function chileLocalToDate(value: string): Date | null {
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(text)) return null;
  const wall = Date.parse(`${text.length === 16 ? `${text}:00` : text}Z`);
  if (Number.isNaN(wall)) return null;
  // Dos pasadas: la primera usa el desfase del instante aproximado y la
  // segunda corrige si el valor cae al otro lado de un cambio de hora.
  let timestamp = wall - chileOffsetMinutes(new Date(wall)) * 60000;
  timestamp = wall - chileOffsetMinutes(new Date(timestamp)) * 60000;
  return new Date(timestamp);
}

/** Formatea un instante como valor de `<input type="datetime-local">` en Chile. */
export function dateToChileInput(value: Date | null | undefined): string {
  if (!value) return "";
  const parts = inputFormatter.formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export function chileDayRange(from: number, to: number, maxDays = 400): string[] {
  const last = chileDay(to);
  const cursor = new Date(`${chileDay(from)}T00:00:00Z`);
  const keys: string[] = [];
  for (let index = 0; index < maxDays; index++) {
    const key = cursor.toISOString().slice(0, 10);
    keys.push(key);
    if (key >= last) break;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return keys;
}
