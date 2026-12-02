import { describe, expect, it, vi } from "vitest";
import { buildPaletteEntries, STATIC_SPECS } from "@/components/admin/command-palette-entries";

function makeContext() {
  return {
    unread: 3,
    pendingSuggestions: 2,
    push: vi.fn((href: string) => () => `push:${href}`),
    assign: vi.fn((url: string) => () => `assign:${url}`),
    openShortcuts: vi.fn(),
  };
}

describe("buildPaletteEntries", () => {
  it("incluye la navegación del panel y todas las entradas estáticas, sin ids repetidos", () => {
    const entries = buildPaletteEntries(makeContext());
    const ids = entries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const spec of STATIC_SPECS) expect(ids).toContain(spec.id);
    expect(entries.length).toBeGreaterThan(STATIC_SPECS.length);
  });

  it("asigna insignias a mensajes y sugerencias según el contexto", () => {
    const badges = buildPaletteEntries(makeContext())
      .map((entry) => entry.badge)
      .filter((badge): badge is number => typeof badge === "number" && badge > 0);
    expect(badges).toEqual(expect.arrayContaining([3, 2]));
  });

  it("enruta cada entrada estática por su acción: push, assign o atajos", () => {
    const ctx = makeContext();
    const entries = buildPaletteEntries(ctx);
    const byId = (id: string) => entries.find((entry) => entry.id === id);

    expect(byId("new-project")?.onSelect()).toBe("push:/admin/proyectos?new=1");
    expect(byId("export-json")?.onSelect()).toBe("assign:/admin/exportar");
    expect(byId("shortcuts")?.onSelect).toBe(ctx.openShortcuts);
  });
});
