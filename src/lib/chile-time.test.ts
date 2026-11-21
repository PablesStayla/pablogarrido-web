import { describe, expect, it } from "vitest";
import {
  chileDay,
  chileDayRange,
  chileLocalToDate,
  chileYear,
  dateToChileInput,
  formatChileDateTime,
} from "./chile-time";

const TZ = "America/Santiago";
const referenceDT = new Intl.DateTimeFormat("es-CL", {
  timeZone: TZ,
  dateStyle: "medium",
  timeStyle: "short",
});

// Instantes fijos alrededor de los cambios de hora de Chile 2026:
// DST termina el 05-04 (00:00 -> 23:00 del 04) y comienza el 06-09 (00:00 -> 01:00).
const DST_CASES = [
  { iso: "2026-01-15T01:30:00Z", day: "2026-01-14" }, // verano, UTC-3
  { iso: "2026-06-15T01:30:00Z", day: "2026-06-14" }, // invierno, UTC-4
  { iso: "2026-09-06T03:30:00Z", day: "2026-09-05" }, // justo antes de adelantar el reloj
  { iso: "2026-09-06T04:30:00Z", day: "2026-09-06" }, // justo después
  { iso: "2026-04-05T03:30:00Z", day: "2026-04-04" }, // justo antes de atrasar el reloj
  { iso: "2026-04-05T04:30:00Z", day: "2026-04-05" }, // justo después
  { iso: "2026-01-01T01:00:00Z", day: "2025-12-31" }, // año nuevo en Chile, aún 2025
] as const;

describe("chileDay", () => {
  it.each(DST_CASES)("mapea $iso al día chileno $day (DST-safe)", ({ iso, day }) => {
    expect(chileDay(Date.parse(iso))).toBe(day);
  });
});

describe("formatChileDateTime", () => {
  it.each(DST_CASES)("formatea $iso en hora de Chile, no la del servidor", ({ iso }) => {
    const timestamp = Date.parse(iso);
    expect(formatChileDateTime(timestamp)).toBe(referenceDT.format(timestamp));
    expect(formatChileDateTime(new Date(timestamp))).toBe(referenceDT.format(timestamp));
  });

  it("muestra el día chileno cerca de medianoche UTC (Vercel = UTC)", () => {
    expect(formatChileDateTime(Date.parse("2026-06-15T01:30:00Z"))).toContain("14-06-2026");
    expect(formatChileDateTime(Date.parse("2026-09-06T03:30:00Z"))).toContain("05-09-2026");
  });
});

describe("chileYear", () => {
  it("usa el año chileno, no el del servidor", () => {
    expect(chileYear(Date.parse("2026-01-01T01:00:00Z"))).toBe("2025");
    expect(chileYear(Date.parse("2026-07-01T00:00:00Z"))).toBe("2026");
  });
});

describe("chileLocalToDate", () => {
  it("interpreta la hora de pared chilena según el desfase estacional", () => {
    expect(chileLocalToDate("2026-01-15T12:00")?.toISOString()).toBe("2026-01-15T15:00:00.000Z");
    expect(chileLocalToDate("2026-06-15T12:00")?.toISOString()).toBe("2026-06-15T16:00:00.000Z");
    expect(chileLocalToDate("2026-06-15T12:00:30")?.toISOString()).toBe("2026-06-15T16:00:30.000Z");
  });

  it("rechaza valores vacíos o mal formados", () => {
    expect(chileLocalToDate("")).toBeNull();
    expect(chileLocalToDate("   ")).toBeNull();
    expect(chileLocalToDate("mañana")).toBeNull();
    expect(chileLocalToDate("2026-13-40T99:99")).toBeNull();
  });
});

describe("dateToChileInput", () => {
  it("produce el valor del input en hora chilena y conserva el instante", () => {
    expect(dateToChileInput(new Date("2026-06-15T16:00:00Z"))).toBe("2026-06-15T12:00");
    expect(dateToChileInput(null)).toBe("");
    const roundTrip = chileLocalToDate("2026-09-07T09:30");
    expect(roundTrip && dateToChileInput(roundTrip)).toBe("2026-09-07T09:30");
  });
});

describe("chileDayRange", () => {
  const DAY = 86400000;

  it("cubre el cambio de hora de septiembre sin saltos ni duplicados", () => {
    const now = Date.parse("2026-09-10T03:30:00Z");
    expect(chileDayRange(now - 7 * DAY, now)).toEqual([
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
      "2026-09-05",
      "2026-09-06",
      "2026-09-07",
      "2026-09-08",
      "2026-09-09",
      "2026-09-10",
    ]);
  });

  it("cubre el cambio de hora de abril", () => {
    expect(
      chileDayRange(Date.parse("2026-04-01T12:00:00Z"), Date.parse("2026-04-08T12:00:00Z")),
    ).toEqual([
      "2026-04-01",
      "2026-04-02",
      "2026-04-03",
      "2026-04-04",
      "2026-04-05",
      "2026-04-06",
      "2026-04-07",
      "2026-04-08",
    ]);
  });

  it("cruza el año nuevo", () => {
    expect(
      chileDayRange(Date.parse("2025-12-30T12:00:00Z"), Date.parse("2026-01-02T12:00:00Z")),
    ).toEqual(["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02"]);
  });

  it("respeta el tope defensivo", () => {
    const keys = chileDayRange(
      Date.parse("2026-01-01T00:00:00Z"),
      Date.parse("2027-01-01T00:00:00Z"),
      10,
    );
    expect(keys.length).toBeLessThanOrEqual(10);
  });
});
