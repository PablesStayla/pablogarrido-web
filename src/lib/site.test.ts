import { describe, expect, it } from "vitest";
import { pageOpenGraph } from "./site";

describe("pageOpenGraph", () => {
  it("usa la ruta, el título y la descripción de la página (no los de la portada)", () => {
    expect(pageOpenGraph("/cv", "CV", "Experiencia y formación.")).toEqual({
      type: "website",
      locale: "es_CL",
      siteName: "Pablo Garrido",
      url: "/cv",
      title: "CV — Pablo Garrido",
      description: "Experiencia y formación.",
    });
  });

  it("no fija imágenes: las aporta opengraph-image.tsx", () => {
    expect(pageOpenGraph("/cursos/x", "X", "Y")).not.toHaveProperty("images");
  });
});
