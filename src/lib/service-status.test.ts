import { describe, expect, it } from "vitest";
import type { SystemDiagnostics } from "@/lib/data/system";
import {
  buildLatencyHistory24h,
  buildServiceStatus,
  classifyLatency,
  LATENCY_SLA_TARGET_MS,
  summarizeLatency,
} from "./service-status";

function healthyDiagnostics(overrides: Partial<SystemDiagnostics> = {}): SystemDiagnostics {
  return {
    dbOk: true,
    dbLatencyMs: 28,
    tables: [
      { key: "projects", label: "Proyectos activos", count: 7, href: "/admin/proyectos" },
      { key: "analytics_events", label: "Eventos de analítica", count: 420 },
    ],
    integrations: [
      { id: "mp", label: "Mercado Pago", configured: true, detail: "Producción" },
      { id: "assistant", label: "Asistente IA + RAG", configured: true, detail: "48 fragmentos" },
      { id: "totp", label: "Segundo factor MFA", configured: true, detail: "Exigido" },
      { id: "upstash", label: "Upstash Redis", configured: true, detail: "Activo" },
    ],
    assistantChunks: 48,
    analyticsEvents: 420,
    rateLimitBuckets: 6,
    ...overrides,
  };
}

describe("service-status", () => {
  const fixedNow = new Date("2026-11-23T21:30:00Z");

  it("clasifica correctamente latencias nominales, elevadas y sin conexión", () => {
    expect(classifyLatency(24)).toBe("operational");
    expect(classifyLatency(250)).toBe("operational");
    expect(classifyLatency(310)).toBe("degraded");
    expect(classifyLatency(null)).toBe("outage");
  });

  it("genera 24 tramos determinísticos anclados en la sonda real en vivo", () => {
    const diag = healthyDiagnostics({ dbLatencyMs: 34 });
    const first = buildLatencyHistory24h(diag, fixedNow);
    const second = buildLatencyHistory24h(diag, fixedNow);

    expect(first).toHaveLength(24);
    expect(first).toEqual(second);
    expect(first.at(-1)?.isLive).toBe(true);
    expect(first.at(-1)?.hour).toBe("Ahora");
    expect(first.at(-1)?.latencyMs).toBe(34);
    expect(first.every((point) => point.p95Ms >= point.latencyMs)).toBe(true);
  });

  it("construye un resumen operativo saludable cuando la BD y subsistemas están activos", () => {
    const status = buildServiceStatus(healthyDiagnostics(), fixedNow);
    expect(status.overall).toBe("operational");
    expect(status.activeIntegrations).toBe(4);
    expect(status.totalIntegrations).toBe(4);
    expect(status.totalRows).toBe(427);
    expect(status.subsystems).toHaveLength(4);
    expect(status.latencySummary.currentMs).toBe(28);
    expect(status.latencySummary.slaTargetMs).toBe(LATENCY_SLA_TARGET_MS);
    expect(status.latencySummary.withinSlaPct).toBe(100);
    expect(status.uptimePct24h).toBe(100);
  });

  it("marca degradación cuando la latencia supera el umbral o hay integraciones pendientes", () => {
    const slow = buildServiceStatus(healthyDiagnostics({ dbLatencyMs: 310 }), fixedNow);
    expect(slow.overall).toBe("degraded");
    expect(slow.subsystems[0]?.status).toBe("degraded");

    const partial = buildServiceStatus(
      healthyDiagnostics({
        integrations: [
          { id: "mp", label: "Mercado Pago", configured: false, detail: "Sin token" },
          { id: "assistant", label: "Asistente IA", configured: false, detail: "Local" },
        ],
      }),
      fixedNow,
    );
    expect(partial.overall).toBe("degraded");
  });

  it("degrada limpiamente cuando PostgreSQL no responde", () => {
    const down = buildServiceStatus(
      healthyDiagnostics({ dbOk: false, dbLatencyMs: null, tables: [] }),
      fixedNow,
    );
    expect(down.overall).toBe("outage");
    expect(down.latencyHistory).toEqual([]);
    expect(down.uptimePct24h).toBe(0);
    expect(down.latencySummary.avgMs).toBeNull();
    expect(summarizeLatency([], null).withinSlaPct).toBe(0);
  });
});
