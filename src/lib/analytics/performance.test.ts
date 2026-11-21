import { describe, expect, it } from "vitest";
import {
  buildDailyPerformanceSeries,
  classifyVitalValue,
  filterErrorsInRange,
  filterPerformanceSamples,
  formatVitalValue,
  type PerformanceSample,
  summarizeMetricRange,
  summarizePerformanceByPath,
} from "./performance";
import {
  buildHealthStackData,
  computeTimelineDomainMax,
  formatAxisMetricValue,
} from "./performance-d3";

const SAMPLE_DATA: PerformanceSample[] = [
  { day: "2026-11-10", metric: "LCP", value: 1800, path: "/", device: "desktop" },
  { day: "2026-11-10", metric: "LCP", value: 2900, path: "/proyectos", device: "mobile" },
  { day: "2026-11-11", metric: "LCP", value: 2100, path: "/", device: "desktop" },
  { day: "2026-11-12", metric: "LCP", value: 4400, path: "/laboratorio", device: "mobile" },
  { day: "2026-11-12", metric: "CLS", value: 0.04, path: "/", device: "desktop" },
  { day: "2026-11-12", metric: "CLS", value: 0.18, path: "/laboratorio", device: "mobile" },
  { day: "2026-11-12", metric: "INP", value: 110, path: "/proyectos", device: "desktop" },
];

describe("performance: clasificación, filtrado por fecha y agregaciones Web Vitals", () => {
  it("clasifica correctamente umbrales oficiales Bueno / Mejorable / Deficiente", () => {
    expect(classifyVitalValue("LCP", 2400)).toBe("good");
    expect(classifyVitalValue("LCP", 3200)).toBe("needs-improvement");
    expect(classifyVitalValue("LCP", 4500)).toBe("poor");
    expect(classifyVitalValue("CLS", 0.08)).toBe("good");
    expect(classifyVitalValue("CLS", 0.15)).toBe("needs-improvement");
    expect(classifyVitalValue("CLS", 0.31)).toBe("poor");
  });

  it("filtra muestras por rango de fechas, métrica y dispositivo", () => {
    const filtered = filterPerformanceSamples(SAMPLE_DATA, {
      metric: "LCP",
      fromDay: "2026-11-10",
      toDay: "2026-11-11",
    });
    expect(filtered).toHaveLength(3);

    const mobileOnly = filterPerformanceSamples(SAMPLE_DATA, {
      metric: "LCP",
      fromDay: "2026-11-10",
      toDay: "2026-11-12",
      device: "mobile",
    });
    expect(mobileOnly.map((s) => s.value)).toEqual([2900, 4400]);
  });

  it("construye serie diaria continua con percentiles y errores dentro del rango", () => {
    const days = ["2026-11-10", "2026-11-11", "2026-11-12"];
    const errors = [
      { day: "2026-11-09", count: 5 },
      { day: "2026-11-10", count: 1 },
      { day: "2026-11-12", count: 2 },
    ];
    const series = buildDailyPerformanceSeries(
      SAMPLE_DATA,
      days,
      "LCP",
      errors,
      "2026-11-10",
      "2026-11-12",
    );
    expect(series).toHaveLength(3);
    expect(series[0]).toMatchObject({ day: "2026-11-10", samples: 2, p75: 2900, errors: 1 });
    expect(series[1]).toMatchObject({ day: "2026-11-11", samples: 1, p75: 2100, errors: 0 });
    expect(series[2]).toMatchObject({
      day: "2026-11-12",
      samples: 1,
      p75: 4400,
      poor: 1,
      errors: 2,
    });
    expect(filterErrorsInRange(errors, "2026-11-10", "2026-11-12")).toBe(3);
  });

  it("resume percentiles p50/p75/p95, distribución por ruta y D3 helpers", () => {
    const lcpSummary = summarizeMetricRange(SAMPLE_DATA, "LCP");
    expect(lcpSummary.samples).toBe(4);
    expect(lcpSummary.p75).toBe(2900);
    expect(lcpSummary.good).toBe(2);
    expect(lcpSummary.needsImprovement).toBe(1);
    expect(lcpSummary.poor).toBe(1);
    expect(lcpSummary.health).toBe("needs-improvement");

    const byPath = summarizePerformanceByPath(SAMPLE_DATA, "LCP");
    expect(byPath[0].path).toBe("/");
    expect(byPath[0].samples).toBe(2);
    expect(byPath[0].p75).toBe(2100);

    const stackData = buildHealthStackData(SAMPLE_DATA);
    expect(stackData).toHaveLength(5);
    expect(stackData[0].metric).toBe("LCP");
    expect(stackData[0].good).toBe(50);

    const series = buildDailyPerformanceSeries(SAMPLE_DATA, ["2026-11-12"], "LCP");
    expect(computeTimelineDomainMax(series, "LCP")).toBeGreaterThanOrEqual(4400 * 1.15);
    expect(formatAxisMetricValue("LCP", 2500)).toBe("2,5k");
    expect(formatVitalValue("CLS", 0.042)).toContain("0,042");
  });
});
