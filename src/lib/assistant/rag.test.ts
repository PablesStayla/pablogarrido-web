import { describe, expect, it } from "vitest";
import { cosineSimilarity, formatRagContext, ragSources, retrieveRagChunks } from "./rag";

const vec = (...parts: number[]) => parts;

function fakePool(rows: Array<Record<string, unknown>>) {
  return {
    query: async () => ({ rows }),
  };
}

describe("cosineSimilarity", () => {
  it("vectores idénticos tienden a 1", () => {
    expect(cosineSimilarity(vec(1, 2, 3), vec(1, 2, 3))).toBeCloseTo(1, 6);
  });
  it("vectores ortogonales valen 0", () => {
    expect(cosineSimilarity(vec(1, 0), vec(0, 1))).toBe(0);
  });
  it("dimensiones distintas o cero devuelven NaN", () => {
    expect(Number.isNaN(cosineSimilarity(vec(1), vec(1, 2)))).toBe(true);
    expect(Number.isNaN(cosineSimilarity(vec(0, 0), vec(0, 0)))).toBe(true);
  });
});

describe("retrieveRagChunks", () => {
  it("devuelve los k mejores por similitud y descarta los débiles", async () => {
    const rows = [
      { kind: "a", locator: "/a", title: "A", body: "aaa", embedding: [1, 0, 0] },
      { kind: "b", locator: "/b", title: "B", body: "bbb", embedding: [0.9, 0.1, 0] },
      { kind: "c", locator: "/c", title: "C", body: "ccc", embedding: [0, 1, 0] },
      { kind: "d", locator: "/d", title: "D", body: "ddd", embedding: [0, 0, 1] },
    ];
    const hits = await retrieveRagChunks(fakePool(rows), vec(1, 0, 0), { topK: 2, minScore: 0.3 });
    expect(hits.map((h) => h.title)).toEqual(["A", "B"]);
    expect(hits[0].score).toBeGreaterThanOrEqual(hits[1].score);
  });

  it("omite filas con dimensión distinta y JSON string parsable", async () => {
    const rows = [
      { kind: "a", locator: "/a", title: "A", body: "aaa", embedding: "{1,0}" },
      { kind: "b", locator: "/b", title: "B", body: "bbb", embedding: [1, 0, 0, 0] },
      { kind: "c", locator: "/c", title: "C", body: "ccc", embedding: [0.5, 0.5] },
    ];
    const hits = await retrieveRagChunks(fakePool(rows), vec(1, 0), { topK: 3, minScore: 0 });
    expect(hits.map((h) => h.locator).sort()).toEqual(["/a", "/c"]);
  });

  it("tabla vacía devuelve []", async () => {
    expect(await retrieveRagChunks(fakePool([]), vec(1, 0))).toEqual([]);
  });

  it("graph: el mejor hit gana siempre que supere el umbral mínimo", async () => {
    const rows = [
      { kind: "x", locator: "/x", title: "X", body: "xxx", embedding: [1, 0.2] },
      { kind: "y", locator: "/y", title: "Y", body: "yyy", embedding: [0.2, 1] },
    ];
    const [first] = await retrieveRagChunks(fakePool(rows), vec(1, 0), { topK: 1, minScore: 0.1 });
    expect(first.locator).toBe("/x");
  });

  it("prioriza levemente chunks de la página actual del visitante", async () => {
    const rows = [
      { kind: "a", locator: "/proyectos", title: "General", body: "a", embedding: [0.95, 0.31] },
      { kind: "b", locator: "/cursos", title: "Cursos", body: "b", embedding: [0.92, 0.39] },
    ];
    const [first] = await retrieveRagChunks(fakePool(rows), vec(1, 0), {
      topK: 2,
      minScore: 0.2,
      currentPage: "/cursos",
    });
    expect(first.locator).toBe("/cursos");
  });
});

describe("formatRagContext y ragSources", () => {
  it("numera el contexto con localizador y título", () => {
    const block = formatRagContext([
      { kind: "a", locator: "/a", title: "A", body: "aaa", score: 0.9 },
      { kind: "b", locator: "/b", title: "B", body: "bbb", score: 0.8 },
    ]);
    expect(block).toContain("[1] A (/a)");
    expect(block).toContain("[2] B (/b)");
  });
  it("ragSources dedupes locators preserving order", () => {
    const hits = [
      { kind: "a", locator: "/a", title: "A", body: "", score: 1 },
      { kind: "b", locator: "/a", title: "A2", body: "", score: 0.9 },
      { kind: "c", locator: "/c", title: "C", body: "", score: 0.8 },
    ];
    expect(ragSources(hits)).toEqual(["/a", "/c"]);
  });
});

describe("coerceEmbedding vía retrieveRagChunks (fija el comportamiento)", () => {
  const row = (embedding: unknown) => ({
    kind: "k",
    locator: "/k",
    title: "K",
    body: "b",
    embedding,
  });
  const hits = async (embedding: unknown) =>
    (await retrieveRagChunks(fakePool([row(embedding)]), vec(1, 0), { topK: 3, minScore: -1 }))
      .length;

  it("acepta arreglos numéricos, de texto numérico y texto con o sin llaves", async () => {
    expect(await hits([1, 0])).toBe(1);
    expect(await hits(["1", "0"])).toBe(1);
    expect(await hits(" {1,0} ")).toBe(1);
    expect(await hits("1,0")).toBe(1);
  });

  it("descarta texto vacío, valores no numéricos y tipos inesperados", async () => {
    expect(await hits("{}")).toBe(0);
    expect(await hits("")).toBe(0);
    expect(await hits("{1,x}")).toBe(0);
    expect(await hits([1, "x"])).toBe(0);
    expect(await hits(null)).toBe(0);
    expect(await hits({ 0: 1, 1: 0 })).toBe(0);
    expect(await hits(42)).toBe(0);
  });
});

describe("cosineSimilarity: casos límite (fija el comportamiento)", () => {
  it("vacíos o con un solo vector nulo devuelven NaN; opuestos valen -1", () => {
    expect(Number.isNaN(cosineSimilarity([], []))).toBe(true);
    expect(Number.isNaN(cosineSimilarity(vec(1, 0), vec(0, 0)))).toBe(true);
    expect(Number.isNaN(cosineSimilarity(vec(0, 0), vec(1, 0)))).toBe(true);
    expect(cosineSimilarity(vec(1, 2), vec(-1, -2))).toBeCloseTo(-1, 6);
    expect(cosineSimilarity(vec(3, 4), vec(4, 3))).toBeCloseTo(24 / 25, 6);
  });
});
