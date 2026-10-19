import { beforeEach, describe, expect, it, vi } from "vitest";

// biome-ignore lint/suspicious/noExplicitAny: mocks de DB en tests de adminSearch

// ── Mock de @/db ────────────────────────────────────────────────────────────

const createMockDb = () => {
  const select = vi.fn().mockReturnThis();
  const from = vi.fn().mockReturnThis();
  const where = vi.fn().mockReturnThis();
  const all = vi.fn().mockResolvedValue([]);

  return {
    select,
    from,
    where,
    all,
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    distinct: vi.fn().mockReturnThis(),
    selectDistinct: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    run: vi.fn().mockResolvedValue(undefined),
  };
};

vi.mock("@/db", () => ({
  getDb: vi.fn(),
}));

import { getDb } from "@/db";
import { adminSearch } from "./data";

const mockDb = vi.mocked(getDb);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("adminSearch: búsqueda global del panel", () => {
  it("devuelve [] cuando la consulta está vacía", async () => {
    const result = await adminSearch("");
    expect(result).toEqual([]);
    expect(mockDb).not.toHaveBeenCalled();
  });

  it("busca en proyectos, mensajes, cursos y experiencia", async () => {
    const mockDbInstance = createMockDb();
    mockDb.mockResolvedValue(mockDbInstance as any);

    const mockRows = [
      {
        id: 1,
        title: "Planta Flotación",
        category: "Flotación",
        year: "2023",
        summary: "Optimización de recuperación Cu",
      },
      {
        id: 2,
        title: "Balance Masa",
        category: "Balance",
        year: "2022",
        summary: "Fórmula de dos productos",
      },
    ];

    const mockMessages = [
      { id: 10, name: "Juan Pérez", email: "juan@test.cl", body: "Consulta sobre flotación" },
    ];

    const mockCourses = [
      {
        id: 100,
        title: "Fundamentos de Flotación",
        slug: "fundamentos-flotacion",
        summary: "Curso intro",
        status: "published",
      },
    ];

    const mockExperience = [
      { id: 200, role: "Ingeniero de Flotación", company: "Minera X", period: "2020-2023" },
    ];

    mockDbInstance.all
      .mockResolvedValueOnce(mockRows)
      .mockResolvedValueOnce(mockMessages)
      .mockResolvedValueOnce(mockCourses)
      .mockResolvedValueOnce(mockExperience);

    const result = await adminSearch("flotación");

    expect(result.length).toBeGreaterThan(0);
    const proyectos = result.filter((r) => r.type === "proyecto");
    expect(proyectos.length).toBe(1);
    expect(proyectos[0].title).toBe("Planta Flotación");

    const mensajes = result.filter((r) => r.type === "mensaje");
    expect(mensajes.length).toBe(1);
    expect(mensajes[0].title).toBe("Juan Pérez");

    const cursos = result.filter((r) => r.type === "curso");
    expect(cursos.length).toBe(1);
    expect(cursos[0].title).toBe("Fundamentos de Flotación");

    const experiencias = result.filter((r) => r.type === "experiencia");
    expect(experiencias.length).toBe(1);
    expect(experiencias[0].title).toBe("Ingeniero de Flotación");
  });

  it("limita los resultados a 20", async () => {
    const mockDbInstance = createMockDb();
    mockDb.mockResolvedValue(mockDbInstance as any);

    const manyProjects = Array.from({ length: 25 }, (_, i) => ({
      id: i,
      title: `Proyecto ${i}`,
      category: "test",
      year: "2023",
      summary: "search term",
    }));

    mockDbInstance.all
      .mockResolvedValueOnce(manyProjects)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await adminSearch("search term");
    expect(result.length).toBeLessThanOrEqual(20);
  });

  it("no devuelve resultados cuando no hay coincidencias", async () => {
    const mockDbInstance = createMockDb();
    mockDb.mockResolvedValue(mockDbInstance as any);

    mockDbInstance.all
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await adminSearch("xyz123");
    expect(result).toEqual([]);
  });

  it("maneja errores de BD gracefully", async () => {
    const mockDbInstance = createMockDb();
    mockDb.mockResolvedValue(mockDbInstance as any);

    mockDbInstance.all
      .mockRejectedValueOnce(new Error("BD caída"))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await adminSearch("cualquier cosa");
    expect(result).toEqual([]);
  });
});
