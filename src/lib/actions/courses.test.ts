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

import {
  deleteCourse,
  deleteLesson,
  deleteTemplate,
  saveCourse,
  saveLesson,
  saveTemplate,
} from "./courses";
import { createMockActionDb, formOf } from "./test-helpers";

function makeDb(existing: unknown = { id: 1 }) {
  const mock = createMockActionDb(existing);
  getDbMock.mockResolvedValue(mock.db);
  return { inserts: mock.inserts, updates: mock.updates };
}

describe("actions/courses", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("crea, actualiza y envía cursos a la papelera junto con sus lecciones", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });

    await expect(saveCourse(formOf({ title: "" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/cursos?error=invalid",
    );

    const db = makeDb({ id: 2, title: "Anterior" });
    await expect(
      saveCourse(
        formOf({
          slug: "flotacion-avanzada",
          title: "Flotación avanzada",
          summary: "Resumen técnico completo.",
          landingMd: "# Programa",
          priceClp: "59900",
          published: "on",
          sortOrder: "1",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/cursos?saved=1");
    expect(db.inserts).toHaveLength(1);
    expect(updateTagsMock).toHaveBeenCalledWith("courses");

    await expect(deleteCourse(formOf({ id: "2" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/cursos?trashed=1",
    );
    expect(db.updates).toHaveLength(2);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "content.delete_course", detail: "#2" }),
    );
  });

  it("crea, valida y elimina lecciones exigiendo courseId", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });

    await expect(saveLesson(formOf({ title: "Intro" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/cursos?error=invalid",
    );

    const db = makeDb({ id: 9, title: "Lección 1" });
    await expect(
      saveLesson(
        formOf({
          courseId: "4",
          slug: "leccion-1",
          title: "Cinética de flotación",
          contentMd: "Contenido técnico",
          sortOrder: "1",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/cursos/4?saved=1");
    expect(db.inserts).toHaveLength(1);

    await expect(deleteLesson(formOf({ id: "9", courseId: "4" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/cursos/4?trashed=1",
    );
    expect(db.updates).toHaveLength(1);
  });

  it("crea, actualiza y elimina plantillas validando con Zod", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    const db = makeDb({ id: 5, title: "Plantilla" });

    await expect(
      saveTemplate(
        formOf({
          id: "5",
          slug: "balance-masas",
          title: "Planilla balance de masas",
          descriptionMd: "Descripción de la planilla",
          priceClp: "19900",
          fileName: "balance.xlsx",
          published: "on",
          sortOrder: "2",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/admin/plantillas?saved=1");
    expect(db.updates).toHaveLength(1);

    await expect(deleteTemplate(formOf({ id: "5" }))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/plantillas?trashed=1",
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/plantillas");
  });
});
