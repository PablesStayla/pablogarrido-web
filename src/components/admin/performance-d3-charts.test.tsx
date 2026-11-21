import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DailyErrorPoint, PerformanceSample } from "@/lib/analytics/performance";
import { PerformanceMetricsDashboard } from "./performance-d3-charts";

const SAMPLES: PerformanceSample[] = [
  { day: "2026-11-10", metric: "LCP", value: 1850, path: "/", device: "desktop" },
  { day: "2026-11-11", metric: "LCP", value: 2700, path: "/proyectos", device: "mobile" },
  { day: "2026-11-12", metric: "INP", value: 140, path: "/laboratorio", device: "desktop" },
  { day: "2026-11-12", metric: "CLS", value: 0.045, path: "/", device: "desktop" },
];

const ERRORS: DailyErrorPoint[] = [
  { day: "2026-11-10", count: 1 },
  { day: "2026-11-12", count: 2 },
];

describe("PerformanceMetricsDashboard", () => {
  it("renderiza métricas, controles de fecha, selector de Web Vitals y contenedores D3", () => {
    const html = renderToStaticMarkup(
      <PerformanceMetricsDashboard
        samples={SAMPLES}
        dailyErrors={ERRORS}
        dayKeys={["2026-11-10", "2026-11-11", "2026-11-12"]}
        initialFrom="2026-11-10"
        initialTo="2026-11-12"
      />,
    );

    expect(html).toContain("LCP · p75");
    expect(html).toContain("INP · p75");
    expect(html).toContain("CLS · p75");
    expect(html).toContain("TTFB · p75");
    expect(html).toContain("FCP · p75");
    expect(html).toContain('type="date"');
    expect(html).toContain("2026-11-10");
    expect(html).toContain("2026-11-12");
    expect(html).toContain("Selector temporal D3");
    expect(html).toContain("Distribución Core Web Vitals");
    expect(html).toContain("Desglose por ruta");
    expect(html).toContain("Ver tabla diaria de rendimiento");
  });

  it("tolera series vacías sin romper el render SSR", () => {
    const html = renderToStaticMarkup(
      <PerformanceMetricsDashboard
        samples={[]}
        dailyErrors={[]}
        dayKeys={["2026-11-14", "2026-11-15"]}
        initialFrom="2026-11-14"
        initialTo="2026-11-15"
      />,
    );

    expect(html).toContain("Todavía no hay mediciones de LCP");
    expect(html).toContain("Sin muestras en el filtro actual");
  });
});
