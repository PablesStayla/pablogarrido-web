import { describe, expect, it } from "vitest";
import { chileDay } from "@/lib/chile-time";
import {
  addIsoDays,
  chileMidnightMs,
  diffIsoDaysInclusive,
  isIsoDay,
  resolveAnalyticsRange,
} from "./date-range";

describe("date-range: validación y conversión en America/Santiago", () => {
  it("valida fechas YYYY-MM-DD reales y rechaza fechas inválidas", () => {
    expect(isIsoDay("2026-11-15")).toBe(true);
    expect(isIsoDay("2026-02-28")).toBe(true);
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("2026-13-01")).toBe(false);
    expect(isIsoDay("15-11-2026")).toBe(false);
  });

  it("calcula la medianoche exacta en Chile en horario de verano e invierno", () => {
    const summerMidnight = chileMidnightMs("2026-11-15");
    expect(chileDay(summerMidnight)).toBe("2026-11-15");
    expect(chileDay(summerMidnight - 1)).toBe("2026-11-14");

    const winterMidnight = chileMidnightMs("2026-07-10");
    expect(chileDay(winterMidnight)).toBe("2026-07-10");
    expect(chileDay(winterMidnight - 1)).toBe("2026-07-09");
  });

  it("resuelve presets estándar (7, 30, 90) y cae a 30 ante valores desconocidos", () => {
    const now = Date.UTC(2026, 10, 15, 18, 0, 0);
    const seven = resolveAnalyticsRange({ days: "7" }, now);
    expect(seven.mode).toBe("preset");
    expect(seven.days).toBe(7);

    const fallback = resolveAnalyticsRange({ days: "123" }, now);
    expect(fallback.mode).toBe("preset");
    expect(fallback.days).toBe(30);
  });

  it("resuelve un rango personalizado ordenado y acotado a hoy", () => {
    const now = Date.UTC(2026, 10, 15, 18, 0, 0);
    // Fechas invertidas + to en el futuro: debe normalizar y acotar a hoy.
    const range = resolveAnalyticsRange({ from: "2026-12-01", to: "2026-11-10" }, now);
    expect(range.mode).toBe("custom");
    expect(range.from).toBe("2026-11-10");
    expect(range.to).toBe("2026-11-15");
    expect(range.days).toBe(6);
    expect(range.dayKeys).toEqual([
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
      "2026-11-14",
      "2026-11-15",
    ]);
    expect(range.endMs - range.startMs).toBe(range.prevEndMs - range.prevStartMs);
  });

  it("acota rangos personalizados extensos al máximo permitido", () => {
    const now = Date.UTC(2026, 10, 15, 18, 0, 0);
    const range = resolveAnalyticsRange({ from: "2025-01-01", to: "2026-11-15" }, now, 90);
    expect(range.days).toBe(90);
    expect(diffIsoDaysInclusive(range.from, range.to)).toBe(90);
    expect(addIsoDays(range.to, -89)).toBe(range.from);
  });
});
