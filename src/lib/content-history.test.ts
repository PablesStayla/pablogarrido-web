import { describe, expect, it } from "vitest";
import { changedContentFields, parseVersionDiff, readableValue } from "./content-history";

describe("parseVersionDiff", () => {
  it("devuelve antes y después de un diff válido", () => {
    const parsed = parseVersionDiff(JSON.stringify({ before: { id: 1 }, after: { id: 1, a: 2 } }));
    expect(parsed.before).toEqual({ id: 1 });
    expect(parsed.after).toEqual({ id: 1, a: 2 });
  });

  it("tolera diff vacío o JSON corrupto", () => {
    expect(parseVersionDiff("")).toEqual({ before: null, after: null });
    expect(parseVersionDiff("{no-json")).toEqual({ before: null, after: null });
    expect(parseVersionDiff(JSON.stringify([1, 2]))).toEqual({ before: null, after: null });
  });
});

describe("changedContentFields", () => {
  it("ignora id y marcas de tiempo", () => {
    const fields = changedContentFields(
      { id: 1, title: "A", updatedAt: "2026-01-01" },
      { id: 1, title: "B", updatedAt: "2026-02-02" },
    );
    expect(fields).toEqual([{ field: "title", before: "A", after: "B" }]);
  });

  it("incluye campos presentes solo en una versión", () => {
    const fields = changedContentFields({ outcome: "x" }, {});
    expect(fields).toEqual([{ field: "outcome", before: "x", after: undefined }]);
  });
});

describe("readableValue", () => {
  it("acota textos largos y representa vacíos", () => {
    expect(readableValue("")).toBe("—");
    expect(readableValue("abc")).toBe("abc");
    expect(readableValue({ a: 1 })).toBe('{"a":1}');
    expect(readableValue("x".repeat(10), 5)).toBe("xxxxx…");
  });
});
