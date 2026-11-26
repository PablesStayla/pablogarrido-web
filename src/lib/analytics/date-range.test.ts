import { describe, expect, it } from "vitest";
import {
  chileDayStartMs,
  DEFAULT_ANALYTICS_DAYS,
  diffIsoDaysInclusive,
  formatChileDayLabel,
  isValidIsoDay,
  MAX_ANALYTICS_RANGE_DAYS,
  resolveAnalyticsDateWindow,
  shiftIsoDay,
  validateAnalyticsDateRange,
} from "./date-range";
import { buildAnalyticsPeriodBounds } from "./report";

const NOW_UTC = Date.UTC(2026, 10, 22, 15, 0, 0); // 2026-11-22 12:00 en Chile (CLST -03:00)

describe("date-range utilities", () => {
  it("valida fechas calendario ISO reales y rechaza fechas imposibles", () => {
    expect(isValidIsoDay("2026-02-28")).toBe(true);
    expect(isValidIsoDay("2024-02-29")).toBe(true);
    expect(isValidIsoDay("2026-02-29")).toBe(false);
    expect(isValidIsoDay("2026-02-31")).toBe(false);
    expect(isValidIsoDay("2026-13-01")).toBe(false);
    expect(isValidIsoDay("22-11-2026")).toBe(false);
  });

  it("desplaza días calendario y calcula días inclusivos con precisión", () => {
    expect(shiftIsoDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftIsoDay("2026-11-22", -29)).toBe("2026-10-24");
    expect(diffIsoDaysInclusive("2026-11-22", "2026-11-22")).toBe(1);
    expect(diffIsoDaysInclusive("2026-10-24", "2026-11-22")).toBe(30);
  });

  it("respeta el cambio de hora (DST) en America/Santiago al calcular límites diarios", () => {
    // En Chile el cambio a horario de invierno ocurre la medianoche del sábado 4 de abril de 2026 (25 h).
    const startDst = chileDayStartMs("2026-04-04");
    const nextDay = chileDayStartMs("2026-04-05");
    expect(nextDay - startDst).toBe(25 * 3_600_000);

    // Un día regular de noviembre dura exactamente 24 horas.
    const regularStart = chileDayStartMs("2026-11-22");
    const regularEnd = chileDayStartMs("2026-11-23");
    expect(regularEnd - regularStart).toBe(24 * 3_600_000);
  });

  it("valida rangos personalizados y entrega mensajes en español", () => {
    expect(validateAnalyticsDateRange("2026-11-01", "2026-11-15")).toEqual({
      ok: true,
      from: "2026-11-01",
      to: "2026-11-15",
      days: 15,
    });
    expect(validateAnalyticsDateRange("2026-11-20", "2026-11-10")).toMatchObject({
      ok: false,
      code: "inverted_range",
    });
    expect(validateAnalyticsDateRange("2025-01-01", "2026-11-22")).toMatchObject({
      ok: false,
      code: "range_too_large",
    });
    expect(validateAnalyticsDateRange("2026-02-31", "2026-03-05")).toMatchObject({
      ok: false,
      code: "invalid_format",
    });
  });

  it("resuelve por defecto una ventana de 30 días terminando hoy en Chile", () => {
    const window = resolveAnalyticsDateWindow({}, NOW_UTC);
    expect(window.to).toBe("2026-11-22");
    expect(window.from).toBe("2026-10-24");
    expect(window.days).toBe(DEFAULT_ANALYTICS_DAYS);
    expect(window.isCustom).toBe(false);
    expect(window.end).toBeGreaterThan(window.start);
  });

  it("resuelve rangos arbitrarios de 1 día o varios meses", () => {
    const singleDay = resolveAnalyticsDateWindow({ from: "2026-11-10", to: "2026-11-10" }, NOW_UTC);
    expect(singleDay.days).toBe(1);
    expect(singleDay.isCustom).toBe(true);
    expect(singleDay.end - singleDay.start).toBe(24 * 3_600_000);

    const custom = resolveAnalyticsDateWindow({ from: "2026-08-01", to: "2026-09-15" }, NOW_UTC);
    expect(custom.from).toBe("2026-08-01");
    expect(custom.to).toBe("2026-09-15");
    expect(custom.days).toBe(46);
    expect(custom.isCustom).toBe(true);
  });

  it("recorta rangos mayores a 366 días y revierte entradas inválidas o invertidas al valor por defecto", () => {
    const huge = resolveAnalyticsDateWindow({ from: "2020-01-01", to: "2026-11-22" }, NOW_UTC);
    expect(huge.to).toBe("2026-11-22");
    expect(huge.days).toBe(MAX_ANALYTICS_RANGE_DAYS);
    expect(huge.isCustom).toBe(true);

    const inverted = resolveAnalyticsDateWindow({ from: "2026-11-22", to: "2026-11-01" }, NOW_UTC);
    expect(inverted.days).toBe(DEFAULT_ANALYTICS_DAYS);
    expect(inverted.isCustom).toBe(false);

    const broken = resolveAnalyticsDateWindow({ from: "bad", to: "2026-11-22" }, NOW_UTC);
    expect(broken.days).toBe(DEFAULT_ANALYTICS_DAYS);
    expect(broken.isCustom).toBe(false);
  });

  it("mantiene compatibilidad con parámetros parciales y enlaces históricos ?days=N", () => {
    const onlyFrom = resolveAnalyticsDateWindow({ from: "2026-11-15" }, NOW_UTC);
    expect(onlyFrom.from).toBe("2026-11-15");
    expect(onlyFrom.to).toBe("2026-11-22");
    expect(onlyFrom.days).toBe(8);

    const legacy = resolveAnalyticsDateWindow({ days: "14" }, NOW_UTC);
    expect(legacy.to).toBe("2026-11-22");
    expect(legacy.days).toBe(14);
    expect(legacy.isCustom).toBe(true);
  });

  it("formatea etiquetas de fecha en español sin desfase por zona horaria", () => {
    expect(formatChileDayLabel("2026-11-22")).toContain("22");
    expect(formatChileDayLabel("2026-11-22")).toContain("2026");
  });

  it("calcula límites equivalentes de período actual y anterior para rangos personalizados", () => {
    const window = resolveAnalyticsDateWindow({ from: "2026-11-10", to: "2026-11-14" }, NOW_UTC);
    const bounds = buildAnalyticsPeriodBounds({ start: window.start, end: window.end }, NOW_UTC);
    expect(bounds.start).toBe(window.start);
    expect(bounds.end).toBe(window.end);
    expect(bounds.end - bounds.start).toBe(window.start - bounds.prevStart);
    expect(bounds.dailyEnd).toBe(window.end - 1);
  });
});

describe("caracterización: ?days heredado y rangos parciales", () => {
  const ventana = (params: { from?: string; to?: string; days?: string }) =>
    resolveAnalyticsDateWindow(params, NOW_UTC);

  it("?days acepta solo enteros positivos seguros y respeta el máximo", () => {
    expect(ventana({ days: " 7 " })).toMatchObject({ days: 7, isCustom: true });
    expect(ventana({ days: "100000" }).days).toBe(MAX_ANALYTICS_RANGE_DAYS);
    for (const days of [undefined, "", "abc", "0", "-3", "1.5", "99999999999999999999"]) {
      expect(ventana({ days })).toMatchObject({ days: DEFAULT_ANALYTICS_DAYS, isCustom: false });
    }
  });

  it("solo from usa hoy como fin; solo to completa el inicio por defecto", () => {
    expect(ventana({ from: " 2026-11-01 " })).toMatchObject({
      from: "2026-11-01",
      to: "2026-11-22",
      isCustom: true,
    });
    expect(ventana({ to: "2026-11-10" })).toMatchObject({
      from: shiftIsoDay("2026-11-10", -(DEFAULT_ANALYTICS_DAYS - 1)),
      to: "2026-11-10",
      isCustom: true,
    });
  });

  it("parámetros vacíos o inválidos vuelven a la ventana por defecto", () => {
    for (const params of [{ from: "", to: "" }, { from: "  " }, { to: "no-fecha" }, { to: "  " }]) {
      expect(ventana(params)).toMatchObject({ days: DEFAULT_ANALYTICS_DAYS, isCustom: false });
    }
  });
});
