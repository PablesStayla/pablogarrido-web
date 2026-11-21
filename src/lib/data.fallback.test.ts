import { describe, expect, it, vi } from "vitest";
import { type Db, getDb } from "@/db";
import {
  adminAuditLog,
  adminCriticalAuditSummary,
  getProjects,
  getProjectsLastUpdated,
  getProjectsLastUpdatedFromDb,
} from "./data";

vi.mock("@/db", () => ({
  getDb: vi.fn(() => {
    throw new Error("BD no disponible");
  }),
}));

function makeFakeDb({
  projectsMax,
  settingsUpdatedAt,
}: {
  projectsMax?: unknown;
  settingsUpdatedAt?: unknown;
}) {
  let callIndex = 0;
  return {
    select: () => ({
      from: () => {
        const current = callIndex++;
        if (current === 0) {
          return Promise.resolve([{ value: projectsMax }]);
        }
        return {
          where: () => ({
            limit: () =>
              Promise.resolve(settingsUpdatedAt ? [{ updatedAt: settingsUpdatedAt }] : []),
          }),
        };
      },
    }),
  } as unknown as Db;
}

function makeAuditMockDb(totalRows: number, sampleRows: unknown[]) {
  const capturedWhere: unknown[] = [];
  const db = {
    select: (projection?: Record<string, unknown>) => ({
      from: () => {
        if (projection && "value" in projection) {
          return {
            where: (clause: unknown) => {
              capturedWhere.push(clause);
              return Promise.resolve([{ value: totalRows }]);
            },
          };
        }
        return {
          where: (clause: unknown) => {
            capturedWhere.push(clause);
            return {
              orderBy: () => {
                const ordered = Promise.resolve(sampleRows) as Promise<unknown[]> & {
                  limit: () => { offset: () => Promise<unknown[]> };
                };
                ordered.limit = () => ({
                  offset: () => Promise.resolve(sampleRows),
                });
                return ordered;
              },
            };
          },
        };
      },
    }),
  } as unknown as Db;

  return { db, capturedWhere };
}

describe("getProjects: degradación elegante cuando la BD no está disponible", () => {
  it("devuelve [] cuando la BD no está disponible", async () => {
    expect(await getProjects()).toEqual([]);
  });

  it("getProjectsLastUpdated devuelve undefined cuando la BD no está disponible", async () => {
    expect(await getProjectsLastUpdated()).toBeUndefined();
  });
});

describe("getProjectsLastUpdatedFromDb", () => {
  it("prioriza max(projects.updatedAt) cuando existe un Date", async () => {
    const projectDate = new Date("2026-10-12T15:30:00.000Z");
    const settingsDate = new Date("2026-09-01T10:00:00.000Z");
    const db = makeFakeDb({ projectsMax: projectDate, settingsUpdatedAt: settingsDate });
    expect(await getProjectsLastUpdatedFromDb(db)).toEqual(projectDate);
  });

  it("acepta cadenas ISO provenientes del driver o caché serializada", async () => {
    const db = makeFakeDb({ projectsMax: "2026-11-05T18:45:00.000Z" });
    expect(await getProjectsLastUpdatedFromDb(db)).toEqual(new Date("2026-11-05T18:45:00.000Z"));
  });

  it("cae a settings.updatedAt cuando no hay proyectos registrados", async () => {
    const settingsDate = new Date("2026-08-20T12:00:00.000Z");
    const db = makeFakeDb({ projectsMax: null, settingsUpdatedAt: settingsDate });
    expect(await getProjectsLastUpdatedFromDb(db)).toEqual(settingsDate);
  });

  it("devuelve undefined cuando ni proyectos ni settings tienen fecha válida", async () => {
    const db = makeFakeDb({ projectsMax: 0, settingsUpdatedAt: undefined });
    expect(await getProjectsLastUpdatedFromDb(db)).toBeUndefined();
  });
});

describe("adminAuditLog: filtros por acción y búsqueda", () => {
  it("omite cláusula where cuando no hay acción ni búsqueda", async () => {
    const { db, capturedWhere } = makeAuditMockDb(0, []);
    vi.mocked(getDb).mockResolvedValueOnce(db);

    const res = await adminAuditLog({ page: 3, action: "", query: "   " });
    expect(res).toEqual({ rows: [], total: 0, page: 1, pageCount: 1 });
    expect(capturedWhere).toEqual([undefined, undefined]);
  });

  it("aplica cláusula SQL cuando query y/o action están presentes", async () => {
    const sample = [
      {
        id: 7,
        userEmail: "admin@pablo.cl",
        action: "actualizó",
        entity: "Proyecto",
        detail: "Ajustes",
        event: "content.update",
        ipHash: "",
        userAgent: "",
        diff: "",
        createdAt: new Date("2026-11-10T12:00:00.000Z"),
      },
    ];
    const { db, capturedWhere } = makeAuditMockDb(30, sample);
    vi.mocked(getDb).mockResolvedValueOnce(db);

    const res = await adminAuditLog({
      page: 2,
      action: "actualizó",
      query: "admin@pablo.cl",
      from: "2026-11-01",
      to: "2026-11-16",
    });
    expect(res.total).toBe(30);
    expect(res.page).toBe(2);
    expect(res.pageCount).toBe(2);
    expect(res.rows).toHaveLength(1);
    expect(capturedWhere[0]).toBeDefined();
    expect(capturedWhere[1]).toBeDefined();
  });

  it("aplica filtro de rango de fechas cuando solo se envía from o to", async () => {
    const { db, capturedWhere } = makeAuditMockDb(0, []);
    vi.mocked(getDb).mockResolvedValueOnce(db);

    await adminAuditLog({ from: "2026-11-01" });
    expect(capturedWhere[0]).toBeDefined();
    expect(capturedWhere[1]).toBeDefined();
  });
});

describe("adminCriticalAuditSummary", () => {
  it("resume eventos destructivos de las últimas 24 horas desde audit_log", async () => {
    const now = new Date("2026-11-16T20:00:00.000Z");
    const sample = [
      {
        id: 11,
        userEmail: "admin@pablo.cl",
        action: "eliminó",
        entity: "curso",
        detail: "#1",
        event: "content.delete_course",
        ipHash: "",
        userAgent: "",
        diff: "",
        createdAt: new Date("2026-11-16T19:00:00.000Z"),
      },
      {
        id: 10,
        userEmail: "admin@pablo.cl",
        action: "eliminó",
        entity: "plantilla",
        detail: "#2",
        event: "content.delete_template",
        ipHash: "",
        userAgent: "",
        diff: "",
        createdAt: new Date("2026-11-16T10:00:00.000Z"),
      },
    ];
    const { db, capturedWhere } = makeAuditMockDb(2, sample);
    vi.mocked(getDb).mockResolvedValueOnce(db);

    const summary = await adminCriticalAuditSummary(now);
    expect(capturedWhere).toHaveLength(1);
    expect(capturedWhere[0]).toBeDefined();
    expect(summary.count).toBe(2);
    expect(summary.summaryLabel).toBe("1 curso · 1 plantilla");
    expect(summary.auditHref).toBe("/admin/auditoria?action=elimin%C3%B3");
  });
});
