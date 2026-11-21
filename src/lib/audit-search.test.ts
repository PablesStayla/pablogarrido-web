import { describe, expect, it } from "vitest";
import {
  buildAuditHref,
  buildAuditLikePattern,
  CRITICAL_AUDIT_WINDOW_MS,
  escapeLikePattern,
  isCriticalAuditEntry,
  matchesAuditDateRange,
  matchesAuditQuery,
  normalizeAuditDate,
  normalizeAuditDateRange,
  normalizeAuditQuery,
  resolveAuditDateBounds,
  summarizeCriticalAuditEvents,
} from "./audit-search";

describe("normalizeAuditQuery", () => {
  it("recorta espacios y devuelve cadena vacía para entradas inválidas", () => {
    expect(normalizeAuditQuery("  admin@pablo.cl  ")).toBe("admin@pablo.cl");
    expect(normalizeAuditQuery("   ")).toBe("");
    expect(normalizeAuditQuery(undefined)).toBe("");
    expect(normalizeAuditQuery(42)).toBe("");
  });

  it("limita la longitud máxima de la consulta", () => {
    const longText = "a".repeat(200);
    expect(normalizeAuditQuery(longText)).toHaveLength(120);
  });
});

describe("normalizeAuditDate y normalizeAuditDateRange", () => {
  it("acepta fechas YYYY-MM-DD válidas y descarta formatos inválidos", () => {
    expect(normalizeAuditDate(" 2026-11-16 ")).toBe("2026-11-16");
    expect(normalizeAuditDate("2026-02-30")).toBe("");
    expect(normalizeAuditDate("16/11/2026")).toBe("");
    expect(normalizeAuditDate(undefined)).toBe("");
  });

  it("ordena automáticamente un rango invertido y admite rangos abiertos", () => {
    expect(normalizeAuditDateRange("2026-11-20", "2026-11-10")).toEqual({
      from: "2026-11-10",
      to: "2026-11-20",
    });
    expect(normalizeAuditDateRange("2026-11-10", "")).toEqual({
      from: "2026-11-10",
      to: "",
    });
    expect(normalizeAuditDateRange("", "2026-11-20")).toEqual({
      from: "",
      to: "2026-11-20",
    });
  });

  it("resuelve límites UTC según America/Santiago y evalúa pertenencia", () => {
    const bounds = resolveAuditDateBounds("2026-11-16", "2026-11-16");
    expect(bounds.start).toEqual(new Date("2026-11-16T03:00:00.000Z"));
    expect(bounds.endExclusive).toEqual(new Date("2026-11-17T03:00:00.000Z"));

    expect(
      matchesAuditDateRange(new Date("2026-11-16T03:00:00.000Z"), "2026-11-16", "2026-11-16"),
    ).toBe(true);
    expect(
      matchesAuditDateRange(new Date("2026-11-17T02:59:59.999Z"), "2026-11-16", "2026-11-16"),
    ).toBe(true);
    expect(
      matchesAuditDateRange(new Date("2026-11-17T03:00:00.000Z"), "2026-11-16", "2026-11-16"),
    ).toBe(false);
  });
});

describe("escapeLikePattern y buildAuditLikePattern", () => {
  it("escapa comodines % _ y \\ antes de envolver en %...%", () => {
    expect(escapeLikePattern("100%_test\\ok")).toBe("100\\%\\_test\\\\ok");
    expect(buildAuditLikePattern("  proyecto_1%  ")).toBe("%proyecto\\_1\\%%");
    expect(buildAuditLikePattern("   ")).toBeNull();
  });
});

describe("buildAuditHref", () => {
  it("preserva q, action, from y to al paginar y omite page=1", () => {
    const current = {
      q: "admin@pablo.cl",
      action: "actualizó",
      from: "2026-11-01",
      to: "2026-11-16",
    };
    expect(buildAuditHref(current, { page: 2 })).toBe(
      "/admin/auditoria?q=admin%40pablo.cl&action=actualiz%C3%B3&from=2026-11-01&to=2026-11-16&page=2",
    );
    expect(buildAuditHref(current, { page: 1 })).toBe(
      "/admin/auditoria?q=admin%40pablo.cl&action=actualiz%C3%B3&from=2026-11-01&to=2026-11-16",
    );
  });

  it("permite limpiar búsqueda o fechas manteniendo el filtro de acción", () => {
    const current = {
      q: "proyecto",
      action: "creó",
      from: "2026-11-01",
      to: "2026-11-16",
    };
    expect(buildAuditHref(current, { q: "", from: "", to: "", page: 1 })).toBe(
      "/admin/auditoria?action=cre%C3%B3",
    );
    expect(buildAuditHref(current, { action: "", page: 1 })).toBe(
      "/admin/auditoria?q=proyecto&from=2026-11-01&to=2026-11-16",
    );
    expect(buildAuditHref(current, { action: "", q: "", from: "", to: "" })).toBe(
      "/admin/auditoria",
    );
  });
});

describe("matchesAuditQuery", () => {
  const sample = { userEmail: "Pablo.Garrido@pablo.cl", entity: "Proyecto CFD" };

  it("filtra por usuario o entidad de forma insensible a mayúsculas", () => {
    expect(matchesAuditQuery(sample, "")).toBe(true);
    expect(matchesAuditQuery(sample, "pablo.garrido")).toBe(true);
    expect(matchesAuditQuery(sample, "PROYECTO")).toBe(true);
    expect(matchesAuditQuery(sample, "curso")).toBe(false);
  });
});

describe("isCriticalAuditEntry y summarizeCriticalAuditEvents", () => {
  it("identifica borrados por acción humana o clave de evento destructivo", () => {
    expect(isCriticalAuditEntry({ action: "eliminó", event: "content.delete_course" })).toBe(true);
    expect(isCriticalAuditEntry({ action: "  ELIMINÓ ", event: "" })).toBe(true);
    expect(isCriticalAuditEntry({ action: "otra acción", event: "content.delete_template" })).toBe(
      true,
    );
    expect(isCriticalAuditEntry({ action: "otra acción", event: "message.delete" })).toBe(true);
    expect(isCriticalAuditEntry({ action: "creó", event: "content.create_course" })).toBe(false);
    expect(isCriticalAuditEntry({ action: "actualizó", event: "content.update_template" })).toBe(
      false,
    );
  });

  it("cuenta y agrupa eventos destructivos en las últimas 24 horas ignorando eventos antiguos o no críticos", () => {
    const now = new Date("2026-11-16T20:00:00.000Z");
    const entries = [
      {
        id: 1,
        userEmail: "admin@pablo.cl",
        action: "eliminó",
        entity: "curso",
        detail: "#1",
        event: "content.delete_course",
        createdAt: new Date("2026-11-16T18:00:00.000Z"), // hace 2 h
      },
      {
        id: 2,
        userEmail: "admin@pablo.cl",
        action: "eliminó",
        entity: "plantilla",
        detail: "#2",
        event: "content.delete_template",
        createdAt: new Date("2026-11-16T15:00:00.000Z"), // hace 5 h
      },
      {
        id: 3,
        userEmail: "admin@pablo.cl",
        action: "eliminó",
        entity: "plantilla",
        detail: "#3",
        event: "content.delete_template",
        createdAt: new Date("2026-11-15T22:00:00.000Z"), // hace 22 h
      },
      {
        id: 4,
        userEmail: "admin@pablo.cl",
        action: "eliminó",
        entity: "curso",
        detail: "#4",
        event: "content.delete_course",
        createdAt: new Date("2026-11-15T19:59:59.000Z"), // hace > 24 h (fuera de ventana)
      },
      {
        id: 5,
        userEmail: "admin@pablo.cl",
        action: "actualizó",
        entity: "curso",
        detail: "Fundamentos",
        event: "content.update_course",
        createdAt: new Date("2026-11-16T19:30:00.000Z"), // no destructivo
      },
    ];

    const summary = summarizeCriticalAuditEvents(entries, now, CRITICAL_AUDIT_WINDOW_MS);
    expect(summary.count).toBe(3);
    expect(summary.windowHours).toBe(24);
    expect(summary.byEntity).toEqual([
      { entity: "plantilla", count: 2 },
      { entity: "curso", count: 1 },
    ]);
    expect(summary.summaryLabel).toBe("2 plantillas · 1 curso");
    expect(summary.recent.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(summary.auditHref).toBe("/admin/auditoria?action=elimin%C3%B3");
  });

  it("devuelve estado tranquilo cuando no hay eventos destructivos en la ventana", () => {
    const now = new Date("2026-11-16T20:00:00.000Z");
    const summary = summarizeCriticalAuditEvents([], now);
    expect(summary.count).toBe(0);
    expect(summary.byEntity).toEqual([]);
    expect(summary.summaryLabel).toBe("Sin acciones destructivas en las últimas 24 h");
    expect(summary.auditHref).toBe("/admin/auditoria?action=elimin%C3%B3");
  });
});
