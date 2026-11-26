import { afterEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";

const buildCorpusMock = vi.fn();
const buildCorpusFromDbMock = vi.fn();
const embedTextsMock = vi.fn();

vi.mock("@/lib/assistant/corpus", () => ({
  buildCorpus: () => buildCorpusMock(),
}));
vi.mock("@/lib/assistant/corpus-db", () => ({
  buildCorpusFromDb: (db: unknown) => buildCorpusFromDbMock(db),
}));
vi.mock("@/lib/assistant/embed", () => ({
  embedTexts: (...args: unknown[]) => embedTextsMock(...args),
}));

import { reindexAssistant } from "./reindex";

describe("reindexAssistant", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("aborta sin tocar la BD si el corpus está vacío o faltan embeddings", async () => {
    const txMock = vi.fn();
    const db = { transaction: txMock } as unknown as Db;

    buildCorpusFromDbMock.mockResolvedValueOnce([]);
    await expect(reindexAssistant(db)).rejects.toThrow("corpus vacío");
    expect(txMock).not.toHaveBeenCalled();

    buildCorpusFromDbMock.mockResolvedValueOnce([
      { kind: "about", locator: "/#sobre-mi", title: "Bio", body: "Metalurgia" },
      { kind: "project", locator: "/proyectos", title: "CFD", body: "Simulación" },
    ]);
    embedTextsMock.mockResolvedValueOnce([[0.1, 0.2]]);
    await expect(reindexAssistant(db)).rejects.toThrow("abortando sin tocar la tabla");
    expect(txMock).not.toHaveBeenCalled();
  });

  it("embebe en lotes y reemplaza chunks en una sola transacción (db y static)", async () => {
    const chunks = Array.from({ length: 10 }, (_, idx) => ({
      kind: "project",
      locator: `/proyectos/${idx}`,
      title: `Proyecto ${idx}`,
      body: `Detalle ${idx}`,
    }));
    buildCorpusMock.mockReturnValue(chunks);
    embedTextsMock.mockImplementation(async (texts: string[]) => texts.map((_, i) => [i + 1, 0.5]));

    const deleteMock = vi.fn(async () => undefined);
    const insertValuesMock = vi.fn(async () => undefined);
    const db = {
      transaction: async (fn: (tx: unknown) => Promise<void>) =>
        fn({
          delete: () => deleteMock(),
          insert: () => ({ values: insertValuesMock }),
        }),
    } as unknown as Db;

    const logs: string[] = [];
    const res = await reindexAssistant(db, { source: "static", log: (m) => logs.push(m) });

    expect(res).toEqual({ chunks: 10, source: "static" });
    expect(embedTextsMock).toHaveBeenCalledTimes(2);
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ locator: "/proyectos/0", embedding: [1, 0.5] }),
      ]),
    );
    expect(logs.length).toBeGreaterThanOrEqual(3);
  });
});

describe("reindexAssistant: opciones (fija el comportamiento)", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  const chunk = (i: number) => ({ kind: "k", locator: `/k/${i}`, title: `T${i}`, body: `B${i}` });
  const fakeDb = () => {
    const values = vi.fn();
    const tx = { delete: vi.fn(async () => {}), insert: vi.fn(() => ({ values })) };
    const db = { transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)) };
    return { db: db as unknown as Db, tx, values };
  };

  it("por defecto lee de la BD, registra progreso con log y envía título + cuerpo", async () => {
    const { db, values } = fakeDb();
    buildCorpusFromDbMock.mockResolvedValueOnce([chunk(1)]);
    embedTextsMock.mockResolvedValueOnce([[0.5, 0.5]]);
    const log = vi.fn();
    await expect(reindexAssistant(db, { log })).resolves.toEqual({ chunks: 1, source: "db" });
    expect(buildCorpusMock).not.toHaveBeenCalled();
    expect(embedTextsMock).toHaveBeenCalledWith(["T1\nB1"], "RETRIEVAL_DOCUMENT");
    expect(log.mock.calls.map(([m]) => m)).toEqual([
      "[reindex] corpus construido (db): 1 chunks",
      "[reindex] embeddings 1/1",
    ]);
    expect(values).toHaveBeenCalledWith([
      { kind: "k", locator: "/k/1", title: "T1", body: "B1", embedding: [0.5, 0.5] },
    ]);
  });

  it("aborta si los embeddings superan al corpus y no exige log", async () => {
    const { db } = fakeDb();
    buildCorpusMock.mockReturnValueOnce([chunk(1)]);
    embedTextsMock.mockResolvedValueOnce([[1], [2]]);
    await expect(reindexAssistant(db, { source: "static" })).rejects.toThrow("embebidas 2 de 1");
  });
});
