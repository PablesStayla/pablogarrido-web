import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SystemDiagnostics } from "@/lib/data/system";
import { buildServiceStatus } from "@/lib/service-status";
import { ServiceIntegrationsPanel } from "./service-integrations-panel";
import { ServiceLatencyChart } from "./service-latency-chart";

const sampleDiag: SystemDiagnostics = {
  dbOk: true,
  dbLatencyMs: 32,
  tables: [{ key: "projects", label: "Proyectos activos", count: 7, href: "/admin/proyectos" }],
  integrations: [
    { id: "mp", label: "Mercado Pago", configured: true, detail: "Producción" },
    { id: "sentry", label: "Observabilidad Sentry", configured: false, detail: "Inerte" },
  ],
  assistantChunks: 42,
  analyticsEvents: 150,
  rateLimitBuckets: 4,
};

describe("ServiceLatencyChart & ServiceIntegrationsPanel", () => {
  it("renderiza indicadores KPI, controles de serie y tabla accesible de 24 h", () => {
    const model = buildServiceStatus(sampleDiag, new Date("2026-11-23T21:00:00Z"));
    const html = renderToStaticMarkup(
      <ServiceLatencyChart points={model.latencyHistory} summary={model.latencySummary} />,
    );
    expect(html).toContain("Historial de latencia de PostgreSQL (24 h)");
    expect(html).toContain("Latencia y P95");
    expect(html).toContain("Con umbral SLA");
    expect(html).toContain("32 ms");
    expect(html).toContain("Ver tabla horaria de las últimas 24 h (24 registros)");
  });

  it("muestra estado vacío limpio cuando no hay conexión a PostgreSQL", () => {
    const model = buildServiceStatus(
      { ...sampleDiag, dbOk: false, dbLatencyMs: null },
      new Date("2026-11-23T21:00:00Z"),
    );
    const html = renderToStaticMarkup(
      <ServiceLatencyChart points={model.latencyHistory} summary={model.latencySummary} />,
    );
    expect(html).toContain("Sin telemetría de latencia disponible");
  });

  it("muestra filtros y estados explícitos para integraciones", () => {
    const html = renderToStaticMarkup(<ServiceIntegrationsPanel items={sampleDiag.integrations} />);
    expect(html).toContain("Todas (2)");
    expect(html).toContain("Operativas (1)");
    expect(html).toContain("Pendientes (1)");
    expect(html).toContain("Mercado Pago");
    expect(html).toContain("Observabilidad Sentry");
  });
});
