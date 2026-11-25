import { describe, expect, it } from "vitest";
import { PROJECT_ART_VARIANTS, projectArtVariant } from "./project-art";

describe("projectArtVariant", () => {
  it.each([
    ["/proyectos/mojabilidad-infiltracion-minerales-oxidados", "grains"],
    ["/proyectos/minihidrociclones-en-serie", "cyclone"],
    ["/proyectos/analitica-procesos-industriales", "control"],
    ["/proyectos/mineria-datos-abiertos", "bars"],
    ["/proyectos/software-integracion-herramientas-ia", "nodes"],
    ["/proyectos/cartografia-minera-sig", "map"],
    ["/proyectos/simulacion-metalurgica-flotacion-pourbaix", "kinetics"],
  ])("elige la ilustración por slug: %s → %s", (href, variant) => {
    expect(projectArtVariant(href, 0)).toBe(variant);
  });

  it("rota por posición cuando el slug no coincide con ningún patrón", () => {
    expect(projectArtVariant("/proyectos/otro", 0)).toBe(PROJECT_ART_VARIANTS[0]);
    expect(projectArtVariant("/proyectos/otro", 3)).toBe(PROJECT_ART_VARIANTS[3]);
    expect(projectArtVariant("/proyectos/otro", PROJECT_ART_VARIANTS.length + 1)).toBe(
      PROJECT_ART_VARIANTS[1],
    );
  });

  it("tolera rutas vacías o con barra final", () => {
    expect(PROJECT_ART_VARIANTS).toContain(projectArtVariant("", 2));
    expect(projectArtVariant("/proyectos/minihidrociclones-en-serie/", 0)).toBe("cyclone");
  });
});
