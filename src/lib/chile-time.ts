const CHILE_TIME_ZONE = "America/Santiago";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CHILE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dateFormatter = new Intl.DateTimeFormat("es-CL", {
  timeZone: CHILE_TIME_ZONE,
  dateStyle: "long",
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

export const chileDay = (timestamp: number | Date) => dayFormatter.format(timestamp);

export const formatChileDate = (value: number | Date) => dateFormatter.format(value);

export const formatChileDateTime = (value: number | Date) => dateTimeFormatter.format(value);

export const chileYear = (value: number | Date) => yearFormatter.format(value);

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
