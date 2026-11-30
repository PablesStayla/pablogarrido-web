import { describe, expect, it } from "vitest";
import { matchesQuery, matchesTab } from "./project-filters";

const base = {
  slug: "proyecto-generico",
  category: "Ingeniería",
  tags: ["Python"],
  developmentStatus: "produccion",
  title: "Proyecto genérico",
  summary: "Resumen de prueba",
} as unknown as Parameters<typeof matchesTab>[0];

const p = (overrides: Record<string, unknown>) =>
  ({ ...base, ...overrides }) as Parameters<typeof matchesTab>[0];

describe("matchesTab", () => {
  it("todos acepta cualquier proyecto", () => {
    expect(matchesTab(base, "todos")).toBe(true);
  });

  it("mvp exige developmentStatus mvp", () => {
    expect(matchesTab(p({ developmentStatus: "mvp" }), "mvp")).toBe(true);
    expect(matchesTab(base, "mvp")).toBe(false);
  });

  it("simuladores reconoce slug o categoría", () => {
    expect(matchesTab(p({ slug: "simulacion-flotacion" }), "simuladores")).toBe(true);
    expect(matchesTab(p({ slug: "analitica-planta" }), "simuladores")).toBe(true);
    expect(matchesTab(p({ category: "Analítica industrial" }), "simuladores")).toBe(true);
    expect(matchesTab(p({ category: "Modelamiento" }), "simuladores")).toBe(true);
    expect(matchesTab(base, "simuladores")).toBe(false);
  });

  it("investigacion reconoce categoría o tag CFD", () => {
    expect(matchesTab(p({ category: "Tesis de grado" }), "investigacion")).toBe(true);
    expect(matchesTab(p({ category: "CODELCO" }), "investigacion")).toBe(true);
    expect(matchesTab(p({ category: "Fondecyt" }), "investigacion")).toBe(true);
    expect(matchesTab(p({ tags: ["Ansys CFD"] }), "investigacion")).toBe(true);
    expect(matchesTab(base, "investigacion")).toBe(false);
  });
});

describe("matchesQuery", () => {
  it("consulta vacía acepta todo", () => {
    expect(matchesQuery(base, "")).toBe(true);
  });

  it("busca sin distinguir mayúsculas en título, resumen, categoría y tags", () => {
    expect(matchesQuery(base, "GENÉRICO")).toBe(true);
    expect(matchesQuery(base, "resumen")).toBe(true);
    expect(matchesQuery(base, "ingeniería")).toBe(true);
    expect(matchesQuery(base, "python")).toBe(true);
    expect(matchesQuery(base, "rust")).toBe(false);
  });
});
