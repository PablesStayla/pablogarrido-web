import { describe, expect, it } from "vitest";
import { projects } from "./content";
import {
  filterProjects,
  matchesProjectCategory,
  normalizeSearchText,
  PROJECT_CATEGORIES,
  projectResultsKey,
  topProjectTags,
} from "./projects-filter";

describe("normalizeSearchText", () => {
  it("normaliza mayúsculas, tildes y espacios repetidos", () => {
    expect(normalizeSearchText("  Modelación   CFD  ")).toBe("modelacion cfd");
  });
});

describe("filterProjects", () => {
  it("devuelve todos los proyectos cuando la búsqueda está vacía", () => {
    expect(filterProjects(projects, "")).toHaveLength(projects.length);
    expect(filterProjects(projects, "   ")).toHaveLength(projects.length);
  });

  it("filtra por título ignorando mayúsculas y tildes", () => {
    const matches = filterProjects(projects, "infiltracion");
    expect(matches).toHaveLength(1);
    expect(matches[0]?.title).toContain("Mojabilidad e infiltración");

    const accentMatches = filterProjects(projects, "MODELACIÓN");
    expect(accentMatches).toHaveLength(1);
    expect(accentMatches[0]?.title).toContain("caolinita ultrafina");
  });

  it("filtra por etiquetas exactas o parciales", () => {
    expect(filterProjects(projects, "OpenFOAM").map((p) => p.title)).toEqual([
      "Mojabilidad e infiltración en minerales oxidados",
    ]);
    expect(filterProjects(projects, "cfd").map((p) => p.title)).toEqual([
      "Minihidrociclones en serie: geometría y separación",
      "Modelación CFD para remoción de caolinita ultrafina",
    ]);
    expect(filterProjects(projects, "python").map((p) => p.title)).toEqual([
      "Software e integración de herramientas con IA",
    ]);
  });

  it("no coincide solo por resumen o categoría fuera de título y etiquetas", () => {
    expect(filterProjects(projects, "FONDECYT")).toEqual([]);
  });

  it("devuelve un arreglo vacío cuando no hay coincidencias", () => {
    expect(filterProjects(projects, "inexistente")).toEqual([]);
  });

  it("filtra por categorías predefinidas y las combina con la búsqueda de texto", () => {
    expect(PROJECT_CATEGORIES.map((c) => c.id)).toEqual([
      "all",
      "cfd",
      "hydrometallurgy",
      "data-analytics",
    ]);
    expect(filterProjects(projects, "", "cfd")).toHaveLength(3);
    expect(filterProjects(projects, "", "hydrometallurgy").map((p) => p.title)).toEqual([
      "Mojabilidad e infiltración en minerales oxidados",
    ]);
    expect(filterProjects(projects, "", "data-analytics").map((p) => p.title)).toEqual([
      "Minihidrociclones en serie: geometría y separación",
      "Software e integración de herramientas con IA",
    ]);
    expect(filterProjects(projects, "Python", "data-analytics").map((p) => p.title)).toEqual([
      "Software e integración de herramientas con IA",
    ]);
    expect(filterProjects(projects, "Python", "hydrometallurgy")).toEqual([]);
    expect(matchesProjectCategory(projects[0], "all")).toBe(true);
  });
});

describe("projectResultsKey", () => {
  it("genera una firma estable según los ids visibles", () => {
    expect(projectResultsKey([{ id: 1 }, { id: 3 }])).toBe("1,3");
    expect(projectResultsKey([])).toBe("");
    expect(projectResultsKey([{ id: 2 }, { id: 4 }])).not.toBe(
      projectResultsKey([{ id: 1 }, { id: 2 }, { id: 4 }]),
    );
  });
});

describe("topProjectTags", () => {
  it("extrae etiquetas sugeridas sin duplicados respetando el límite", () => {
    const tags = topProjectTags(projects, 4);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.length).toBeLessThanOrEqual(4);
    expect(new Set(tags.map(normalizeSearchText)).size).toBe(tags.length);
  });
});
