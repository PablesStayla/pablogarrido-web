import { describe, expect, it } from "vitest";
import { isTrashTable, TRASH_ENTITY, TRASH_LABELS, TRASH_TABLES, TRASH_TAG } from "./trash";

describe("trash", () => {
  it("valida nombres de tabla conocidos y rechaza valores arbitrarios", () => {
    for (const table of TRASH_TABLES) {
      expect(isTrashTable(table)).toBe(true);
    }
    expect(isTrashTable("users")).toBe(false);
    expect(isTrashTable("")).toBe(false);
    expect(isTrashTable(null)).toBe(false);
    expect(isTrashTable(123)).toBe(false);
  });

  it("define etiqueta, entidad de auditoría y tag de caché para cada tabla", () => {
    for (const table of TRASH_TABLES) {
      expect(TRASH_LABELS[table].length).toBeGreaterThan(0);
      expect(TRASH_ENTITY[table].length).toBeGreaterThan(0);
      expect(TRASH_TAG[table].length).toBeGreaterThan(0);
    }
  });
});
