import { describe, expect, it, vi } from "vitest";
import * as t from "@/db/schema";

vi.mock("@/db", () => ({ getDb: async () => ({}) }));

const { collectTableCounts } = await import("./system");

/** BD simulada: `from(tabla)` resuelve directo o con `.where` (tablas con papelera). */
function fakeDb(counts: Map<unknown, number>, failing: unknown[] = []) {
  return {
    select: () => ({
      from: (table: unknown) => {
        const resultado = () =>
          failing.includes(table)
            ? Promise.reject(new Error("tabla no disponible"))
            : Promise.resolve([{ value: counts.get(table) ?? 0 }]);
        // Una promesa rechazada que nadie espera (rama `.where`) no debe abortar el test.
        const base = resultado();
        base.catch(() => {});
        return Object.assign(base, { where: resultado });
      },
    }),
  } as never;
}

describe("collectTableCounts", () => {
  it("cuenta cada tabla en orden y expone los totales de operación", async () => {
    const counts = new Map<unknown, number>([
      [t.projects, 4],
      [t.messages, 7],
      [t.assistantChunks, 120],
      [t.analyticsEvents, 9000],
      [t.rateLimits, 15],
    ]);

    const result = await collectTableCounts(fakeDb(counts));

    expect(result.tables).toHaveLength(12);
    expect(result.tables[0]).toEqual({
      key: "projects",
      label: "Proyectos activos",
      count: 4,
      href: "/admin/proyectos",
    });
    expect(result.tables.find((tabla) => tabla.key === "messages")?.count).toBe(7);
    expect(result.assistantChunks).toBe(120);
    expect(result.analyticsEvents).toBe(9000);
    expect(result.rateLimitBuckets).toBe(15);
  });

  it("omite el enlace en las tablas sin vista de panel", async () => {
    const result = await collectTableCounts(fakeDb(new Map()));
    const rag = result.tables.find((tabla) => tabla.key === "assistant_chunks");
    const limites = result.tables.find((tabla) => tabla.key === "rate_limits");
    expect(rag).toBeDefined();
    expect(rag).not.toHaveProperty("href");
    expect(limites).not.toHaveProperty("href");
  });

  it("devuelve null para la tabla que falla y 0 en los totales sin romper el resto", async () => {
    const counts = new Map<unknown, number>([[t.courses, 3]]);
    const result = await collectTableCounts(fakeDb(counts, [t.assistantChunks, t.rateLimits]));

    expect(result.tables.find((tabla) => tabla.key === "assistant_chunks")?.count).toBeNull();
    expect(result.tables.find((tabla) => tabla.key === "courses")?.count).toBe(3);
    expect(result.assistantChunks).toBe(0);
    expect(result.rateLimitBuckets).toBe(0);
  });
});
