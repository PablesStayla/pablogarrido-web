import { describe, expect, it, vi } from "vitest";
import * as t from "@/db/schema";

const filas = new Map<unknown, unknown[]>();

vi.mock("@/db", () => ({
  getDb: async () => ({
    select: () => ({
      from: (tabla: unknown) => ({ where: async () => filas.get(tabla) ?? [] }),
    }),
  }),
}));

const { adminTrash } = await import("./trash");

const dia = (n: number) => new Date(Date.UTC(2026, 10, n));

describe("adminTrash", () => {
  it("unifica las 8 tablas, mapea título/detalle y ordena del borrado más reciente al más antiguo", async () => {
    filas.clear();
    filas.set(t.projects, [
      { id: 1, title: "Proyecto", category: "Analítica", year: "2025", deletedAt: dia(1) },
    ]);
    filas.set(t.courses, [{ id: 2, title: "Curso", slug: "curso", deletedAt: dia(2) }]);
    filas.set(t.templates, [{ id: 3, title: "Plantilla", slug: "plantilla", deletedAt: dia(3) }]);
    filas.set(t.experience, [{ id: 4, role: "Rol", company: "Empresa", deletedAt: dia(4) }]);
    filas.set(t.education, [{ id: 5, degree: "Título", school: "Colegio", deletedAt: dia(5) }]);
    filas.set(t.certifications, [{ id: 6, name: "Certificado", deletedAt: dia(6) }]);
    filas.set(t.skills, [
      { id: 7, name: "Flotación", kind: "area", deletedAt: dia(7) },
      { id: 8, name: "Python", kind: "software", deletedAt: dia(8) },
    ]);
    filas.set(t.languages, [{ id: 9, name: "Inglés", level: "B2", deletedAt: null }]);

    const entradas = await adminTrash();

    expect(entradas.map((e) => `${e.table}:${e.id}`)).toEqual([
      "skill:8",
      "skill:7",
      "certification:6",
      "education:5",
      "experience:4",
      "template:3",
      "course:2",
      "project:1",
      "language:9",
    ]);
    const porId = new Map(entradas.map((e) => [e.id, e]));
    expect(porId.get(1)?.detail).toBe("Analítica · 2025");
    expect(porId.get(4)?.title).toBe("Rol");
    expect(porId.get(4)?.detail).toBe("Empresa");
    expect(porId.get(6)?.detail).toBe("");
    expect(porId.get(7)?.detail).toBe("Área");
    expect(porId.get(8)?.detail).toBe("Software");
    // Sin fecha de borrado se usa la época para no romper el orden.
    expect(porId.get(9)?.deletedAt.getTime()).toBe(0);
  });

  it("devuelve una lista vacía cuando la papelera no tiene elementos", async () => {
    filas.clear();
    expect(await adminTrash()).toEqual([]);
  });
});
