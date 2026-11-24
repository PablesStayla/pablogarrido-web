import { afterEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const revalidatePathMock = vi.fn();
const requireAdminSessionMock = vi.fn();
const adminContentVersionMock = vi.fn();
const auditMock = vi.fn();
const updateTagsMock = vi.fn();
const getDbMock = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (u: string) => redirectMock(u) }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePathMock(p) }));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/lib/data", () => ({
  adminContentVersion: (id: number) => adminContentVersionMock(id),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/lib/revalidate-web", () => ({
  updateTagsWithWebhook: (...tags: unknown[]) => updateTagsMock(...tags),
}));

import { restoreContentVersion } from "./history";

function makeForm(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

describe("actions/history", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("sanitiza el parámetro back para evitar open redirects y valida auditId/evento", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });

    await expect(
      restoreContentVersion(makeForm({ auditId: "0", back: "https://evil.example" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/historial?error=missing-id");

    adminContentVersionMock.mockResolvedValueOnce({
      id: 10,
      event: "auth.login_success",
      entity: "sesión",
      before: { id: 1 },
    });
    await expect(
      restoreContentVersion(makeForm({ auditId: "10", back: "/admin/proyectos" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/proyectos?error=invalid");
  });

  it("restaura un proyecto existente actualizando en BD, auditando y revalidando caché", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    adminContentVersionMock.mockResolvedValue({
      id: 42,
      event: "content.update_project",
      entity: "proyecto",
      before: {
        id: 5,
        slug: "flotacion-cfd",
        title: "Flotación CFD",
        category: "Simulación",
        year: "2026",
        summary: "Resumen técnico suficientemente largo para pasar validación.",
        outcome: "Mejora 3%",
        problem: "Pérdida de fino",
        features: ["Modelo 2D"],
        demoUrl: "",
        repoUrl: "",
        developmentStatus: "mvp",
        tags: ["CFD"],
        featured: true,
        status: "published",
        publishAt: null,
        sortOrder: 1,
      },
    });

    const updateSetMock = vi.fn(() => ({ where: async () => undefined }));
    getDbMock.mockResolvedValue({
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 5, title: "Versión actual" }],
          }),
        }),
      }),
      update: () => ({ set: updateSetMock }),
    });

    await expect(
      restoreContentVersion(makeForm({ auditId: "42", back: "/admin/historial" })),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/historial?saved=1");

    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Flotación CFD", deletedAt: null }),
    );
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "content.restore_version", detail: "versión #42" }),
    );
    expect(updateTagsMock).toHaveBeenCalledWith("projects");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/historial");
  });
});
