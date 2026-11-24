import { describe, expect, it } from "vitest";
import { suggestionsFor } from "@/lib/assistant/suggestions";

describe("suggestionsFor", () => {
  it("la portada mantiene la sugerencia base que consume el e2e", () => {
    const list = suggestionsFor("/", false);
    expect(list[0]).toBe("¿Cuál es la experiencia de Pablo?");
    expect(list).toHaveLength(3);
  });

  it("el panel en inglés mantiene la base en inglés", () => {
    const list = suggestionsFor("/", true);
    expect(list[0]).toBe("What is Pablo's experience?");
  });

  it("en /proyectos prioriza preguntas de esa página", () => {
    const list = suggestionsFor("/proyectos", false);
    expect(list[0]).toMatch(/proyectos|CFD/i);
    expect(list.length).toBeLessThanOrEqual(4);
    expect(list).toContain("¿Cuál es la experiencia de Pablo?");
  });

  it("ignora query/hash y mayúsculas", () => {
    expect(suggestionsFor("/LAB#cinética", false)[0]).toMatch(/experimentos/i);
    expect(suggestionsFor("/proyectos?utm=x", false)[0]).toMatch(/proyectos/i);
  });

  it("ruta desconocida cae al conjunto base", () => {
    expect(suggestionsFor("/404", false)).toEqual(suggestionsFor("/", false));
  });

  it("null/undefined devuelve base", () => {
    expect(suggestionsFor(null, false)[0]).toBe("¿Cuál es la experiencia de Pablo?");
    expect(suggestionsFor(undefined, true)[0]).toBe("What is Pablo's experience?");
  });

  it("ofrece sugerencias contextuales en rutas dinámicas y corrige ortografía", () => {
    expect(suggestionsFor("/proyectos/cfd-minihidrociclones", false)[0]).toMatch(/herramientas/i);
    expect(suggestionsFor("/cursos/flotacion-practica", false)[0]).toMatch(/catálogo/i);
    expect(suggestionsFor("/carrito", false)[0]).toMatch(/comprar/i);
    const lab = suggestionsFor("/proyectos/simulacion-metalurgica-flotacion-pourbaix", false);
    expect(lab.join(" ")).not.toContain("pública");
    expect(lab[0]).toMatch(/experimentos/i);
  });
});
