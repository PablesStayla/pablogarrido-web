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
