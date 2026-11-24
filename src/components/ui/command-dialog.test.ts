import { describe, expect, it } from "vitest";
import { groupIndexedItems } from "@/components/ui/command-dialog";

describe("groupIndexedItems", () => {
  it("devuelve arreglo vacío cuando no hay ítems", () => {
    expect(groupIndexedItems([])).toEqual([]);
  });

  it("agrupa elementos consecutivos conservando índices planos continuos", () => {
    const groups = groupIndexedItems([
      { group: "Navegación", label: "Inicio" },
      { group: "Navegación", label: "Proyectos" },
      { group: "Acciones", label: "Atajos" },
      { group: "Navegación", label: "Contacto" },
    ]);

    expect(groups).toEqual([
      {
        heading: "Navegación",
        entries: [
          { item: { group: "Navegación", label: "Inicio" }, index: 0 },
          { item: { group: "Navegación", label: "Proyectos" }, index: 1 },
        ],
      },
      {
        heading: "Acciones",
        entries: [{ item: { group: "Acciones", label: "Atajos" }, index: 2 }],
      },
      {
        heading: "Navegación",
        entries: [{ item: { group: "Navegación", label: "Contacto" }, index: 3 }],
      },
    ]);
  });
});
