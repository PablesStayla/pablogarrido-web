import { afterEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const revalidatePathMock = vi.fn();
const requireAdminSessionMock = vi.fn();
const auditMock = vi.fn();
const updateTagsMock = vi.fn();
const getDbMock = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (u: string) => redirectMock(u) }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePathMock(p) }));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/lib/revalidate-web", () => ({
  updateTagsWithWebhook: (...tags: unknown[]) => updateTagsMock(...tags),
}));

import { purgeFromTrash, restoreFromTrash } from "./trash";

function formOf(table: string, id: string) {
  const fd = new FormData();
  fd.set("table", table);
  fd.set("id", id);
  return fd;
}

function buildSelectMock(foundRow: unknown, courseDeletedAt?: Date) {
  let selectCount = 0;
  const limit = async () => {
    selectCount += 1;
    if (selectCount === 1) return foundRow ? [foundRow] : [];
    return courseDeletedAt ? [{ deletedAt: courseDeletedAt }] : [];
  };
  return () => ({ from: () => ({ where: () => ({ limit }) }) });
}

function makeTrashDb(foundRow: unknown, courseDeletedAt?: Date) {
  const updateCalls: unknown[] = [];
  const deleteCalls: unknown[] = [];

  getDbMock.mockResolvedValue({
    select: buildSelectMock(foundRow, courseDeletedAt),
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => {
          updateCalls.push({ table, values });
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: async () => {
        deleteCalls.push({ table });
      },
    }),
  });

  return { updateCalls, deleteCalls };
}

describe("actions/trash", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("rechaza tablas desconocidas o elementos inexistentes en la papelera", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });

    await expect(restoreFromTrash(formOf("users", "1"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/papelera?error=invalid",
    );

    makeTrashDb(null);
    await expect(restoreFromTrash(formOf("project", "99"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/papelera?error=missing-id",
    );
  });

  it("restaura un proyecto y un curso (junto a sus lecciones) auditando y revalidando", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    const projDb = makeTrashDb({ id: 3, title: "Flotación" });

    await expect(restoreFromTrash(formOf("project", "3"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/papelera?restored=1",
    );
    expect(projDb.updateCalls).toHaveLength(1);
    expect(updateTagsMock).toHaveBeenCalledWith("projects");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "content.restore_project", detail: "#3" }),
    );

    const deletedAt = new Date("2026-10-01T12:00:00Z");
    const courseDb = makeTrashDb({ id: 8, title: "Curso Cu", deletedAt }, deletedAt);
    await expect(restoreFromTrash(formOf("course", "8"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/papelera?restored=1",
    );
    expect(courseDb.updateCalls).toHaveLength(2);
    expect(updateTagsMock).toHaveBeenCalledWith("courses");
  });

  it("purga definitivamente un curso borrando primero sus lecciones", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    const courseDb = makeTrashDb({ id: 8, title: "Curso Cu" });

    await expect(purgeFromTrash(formOf("course", "8"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/papelera?purged=1",
    );
    expect(courseDb.deleteCalls).toHaveLength(2);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "content.purge_course", detail: "#8" }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/papelera");
  });
});
