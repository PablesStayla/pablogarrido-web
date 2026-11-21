import { describe, expect, it } from "vitest";
import {
  buildAuditPrintMeta,
  buildCasePrintMeta,
  buildCvPrintMeta,
  formatAuditFilterSummary,
  formatPrintDate,
  formatPrintIsoDate,
} from "./print-meta";

describe("print-meta", () => {
  it("formatea la fecha de impresión en español y formato ISO Chile", () => {
    const sample = new Date("2026-11-16T15:30:00Z");
    expect(formatPrintDate(sample)).toBe("16 de noviembre de 2026");
    expect(formatPrintIsoDate(sample)).toBe("2026-11-16");
  });

  it("construye título y subtítulo del currículum con respaldo seguro", () => {
    expect(buildCvPrintMeta("Pablo Garrido", "Ingeniero Civil Metalúrgico")).toEqual({
      eyebrow: "Currículum Vitae",
      title: "Currículum Vitae — Pablo Garrido",
      subtitle: "Pablo Garrido · Ingeniero Civil Metalúrgico",
    });

    expect(buildCvPrintMeta("   ")).toEqual({
      eyebrow: "Currículum Vitae",
      title: "Currículum Vitae — Pablo Garrido",
      subtitle: "Pablo Garrido",
    });
  });

  it("construye metadatos de caso de estudio incluyendo número, categoría y título", () => {
    expect(
      buildCasePrintMeta({
        number: "01",
        category: "Analítica de procesos",
        title: "De datos operacionales a decisiones de ingeniería",
      }),
    ).toEqual({
      eyebrow: "Caso 01 / Analítica de procesos",
      title: "Caso 01 — De datos operacionales a decisiones de ingeniería",
      subtitle: "Pablo Garrido · Analítica de procesos",
    });
  });

  it("construye metadatos y resumen de filtros para exportación PDF de auditoría", () => {
    expect(
      formatAuditFilterSummary({
        total: 12,
        shown: 12,
      }),
    ).toBe("12 registros · Sin filtros aplicados");

    expect(
      buildAuditPrintMeta({
        action: "update",
        q: "proyecto",
        from: "2026-11-01",
        to: "2026-11-16",
        total: 40,
        shown: 25,
      }),
    ).toEqual({
      eyebrow: "Panel de administración · Auditoría",
      title: "Registro de auditoría",
      subtitle:
        "25 de 40 registros · Acción: update · Búsqueda: «proyecto» · Rango: 2026-11-01 a 2026-11-16",
    });
  });
});
