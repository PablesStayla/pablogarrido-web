import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const requireAdminSessionMock = vi.fn();
const adminAllMessagesMock = vi.fn();
const adminAllPurchasesMock = vi.fn();
const adminAllProjectsMock = vi.fn();
const auditRows = vi.fn();

vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/db", () => ({
  getDb: async () => ({
    select: () => ({
      from: () => ({ orderBy: () => ({ limit: async () => auditRows() }) }),
    }),
  }),
}));
vi.mock("@/lib/data", () => ({
  adminAllMessages: () => adminAllMessagesMock(),
  adminAllPurchases: () => adminAllPurchasesMock(),
  adminAllProjects: () => adminAllProjectsMock(),
  adminGetSettings: async () => ({ name: "Pablo" }),
  adminAllExperience: async () => [],
  adminAllEducation: async () => [],
  adminAllCertifications: async () => [],
  adminAllSkills: async () => [],
  adminAllLanguages: async () => [],
  adminAllCourses: async () => [],
  adminAllTemplates: async () => [],
}));

import { GET as exportCsv } from "../../../apps/admin/src/app/admin/(panel)/exportar/csv/route";
import { GET as exportJson } from "../../../apps/admin/src/app/admin/(panel)/exportar/route";

const csvRequest = (entity?: string) =>
  new NextRequest(`http://localhost/admin/exportar/csv${entity ? `?entity=${entity}` : ""}`);

describe("exportación del panel", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  describe("sin sesión", () => {
    it("rechaza el JSON con 401 sin leer datos", async () => {
      requireAdminSessionMock.mockRejectedValue(new Error("No autorizado"));
      const res = await exportJson();
      expect(res.status).toBe(401);
    });

    it("rechaza el CSV con 401 sin leer datos", async () => {
      requireAdminSessionMock.mockRejectedValue(new Error("No autorizado"));
      const res = await exportCsv(csvRequest("messages"));
      expect(res.status).toBe(401);
      expect(adminAllMessagesMock).not.toHaveBeenCalled();
    });
  });

  describe("con sesión", () => {
    it("exporta el contenido en JSON descargable y sin caché", async () => {
      requireAdminSessionMock.mockResolvedValue({});
      const res = await exportJson();
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("content-disposition")).toMatch(
        /^attachment; filename="pablogarrido-contenido-\d{4}-\d{2}-\d{2}\.json"$/,
      );
      const body = await res.json();
      expect(body.settings).toEqual({ name: "Pablo" });
      expect(body).toHaveProperty("exportedAt");
    });

    it("rechaza una entidad desconocida o ausente con 400", async () => {
      requireAdminSessionMock.mockResolvedValue({});
      expect((await exportCsv(csvRequest("usuarios"))).status).toBe(400);
      expect((await exportCsv(csvRequest())).status).toBe(400);
    });

    it("exporta mensajes en CSV con cabeceras seguras", async () => {
      requireAdminSessionMock.mockResolvedValue({});
      adminAllMessagesMock.mockResolvedValue([
        {
          id: 1,
          createdAt: new Date("2026-11-01T10:00:00Z"),
          name: "Ana",
          email: "ana@x.cl",
          read: true,
          body: '=HYPERLINK("http://evil")',
        },
      ]);
      const res = await exportCsv(csvRequest("messages"));
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      const csv = await res.text();
      expect(csv).toContain("Ana");
      // Anti CSV-injection: la fórmula no puede quedar al inicio de una celda.
      expect(csv).not.toMatch(/(^|,|\n)"?=HYPERLINK/);
    });

    it("exporta ventas, proyectos y auditoría", async () => {
      requireAdminSessionMock.mockResolvedValue({});
      adminAllPurchasesMock.mockResolvedValue([
        {
          id: 7,
          createdAt: new Date("2026-11-02T10:00:00Z"),
          buyerName: "Beto",
          buyerEmail: "beto@x.cl",
          status: "paid",
          source: "mp",
          amountClp: 15000,
          mpPaymentId: null,
          items: [{ title: "Curso", unitPriceClp: 15000 }],
        },
      ]);
      adminAllProjectsMock.mockResolvedValue([
        {
          id: 3,
          slug: "flotacion",
          title: "Flotación",
          category: "Simulación",
          year: 2025,
          status: "published",
          developmentStatus: "mvp",
          featured: false,
          tags: ["a", "b"],
        },
      ]);
      auditRows.mockReturnValue([
        {
          id: 9,
          createdAt: new Date("2026-11-03T10:00:00Z"),
          userEmail: "pablo@x.cl",
          event: "auth.login_success",
          action: "inició sesión",
          entity: "sesión",
          detail: "",
        },
      ]);

      expect(await (await exportCsv(csvRequest("sales"))).text()).toContain("Beto");
      expect(await (await exportCsv(csvRequest("projects"))).text()).toContain("flotacion");
      expect(await (await exportCsv(csvRequest("audit"))).text()).toContain("auth.login_success");
    });
  });
});
