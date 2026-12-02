import { describe, expect, it } from "vitest";
import {
  followUpsFor,
  retrieveAnswer,
  retrieveAnswerMatch,
  retrieveCatalogAnswer,
  SIMULATOR_PATH,
} from "./answer";

describe("retrieveAnswer (recuperación local)", () => {
  it("responde sobre la experiencia con contenido real", () => {
    const answer = retrieveAnswer("¿Cuál es la experiencia de Pablo?", false);
    expect(answer).toContain("CODELCO");
    expect(answer).toContain("Universidad de Concepción");
  });
  it("responde sobre disponibilidad", () => {
    expect(retrieveAnswer("¿Está disponible para oportunidades?", false)).toContain("Abierto");
  });
  it("responde sobre el CV", () => {
    expect(retrieveAnswer("¿Dónde descargo su CV?", false)).toContain("cv-pablo-garrido.pdf");
  });
  it("responde sobre proyectos", () => {
    expect(retrieveAnswer("¿Qué proyectos ha hecho?", false)).toContain("Mojabilidad");
  });
  it("responde sobre la tesis CODELCO", () => {
    expect(retrieveAnswer("Cuéntame sobre su memoria en CODELCO", false)).toContain("OpenFOAM");
  });
  it("responde sobre FONDECYT y humectación sin typos", () => {
    expect(retrieveAnswer("Cuéntame sobre el proyecto FONDECYT", false)).toContain("ANSYS Fluent");
    expect(retrieveAnswer("¿Qué es la humectación en lixiviación?", false)).toContain("ácidas");
  });
  it("tutor: flotación con contenido metalúrgico real y ruta actual del simulador", () => {
    const answer = retrieveAnswer("Explícame la flotación por espumas", false);
    expect(answer).toContain("colector");
    expect(answer).toContain("R = R∞");
    expect(answer).toContain(SIMULATOR_PATH);
    expect(answer).not.toContain("/laboratorio");
  });
  it("tutor: balance de masa con la condición de validez", () => {
    expect(retrieveAnswer("¿Qué es la recuperación en un balance de masa?", false)).toContain(
      "c > f > t",
    );
  });
  it("tutor: diagrama Eh-pH del cobre", () => {
    expect(retrieveAnswer("¿Qué muestra el diagrama Eh-pH del cobre?", false)).toContain("Cu₂O");
  });
  it("inglés: responde en inglés en modo en", () => {
    const answer = retrieveAnswer("What is his experience?", true);
    expect(answer).toContain("Experience:");
  });
  it("temas desconocidos devuelven null (fallback honesto)", () => {
    expect(retrieveAnswer("zwxkqvbnm jgfhdsapoqwer", false)).toBeNull();
    expect(retrieveAnswer("¿Cuál es la receta del pastel de choclo?", false)).toBeNull();
  });
  it("remuneración: no inventa cifras", () => {
    expect(retrieveAnswer("¿Cuál es su pretensión de sueldo?", false)).toContain(
      "PabloEGarridoM@gmail.com",
    );
  });
  it("devuelve fuentes estructuradas y tema en retrieveAnswerMatch", () => {
    const match = retrieveAnswerMatch("¿Dónde descargo el CV?", false);
    expect(match?.topic).toBe("cv");
    expect(match?.sources).toContain("/cv-pablo-garrido.pdf");
  });
});

describe("retrieveCatalogAnswer (catálogo vivo)", () => {
  const catalog = {
    courses: [
      {
        slug: "flotacion-practica",
        title: "Flotación Práctica de Sulfuros",
        summary: "Cinética, reactivos y circuitos industriales.",
        priceClp: 49900,
      },
    ],
    templates: [
      {
        slug: "balance-dos-productos",
        title: "Planilla de Balance de Masa",
        priceClp: 14900,
      },
    ],
    projects: [
      {
        slug: "simulacion-metalurgica-flotacion-pourbaix",
        title: "Simulación Metalúrgica Interactiva",
        summary: "Modelos interactivos de flotación, balance y Pourbaix.",
        year: "2025",
      },
    ],
  };

  it("lista cursos publicados con enlaces internos y precio", () => {
    const match = retrieveCatalogAnswer("¿Qué cursos tiene publicados?", false, catalog);
    expect(match?.reply).toContain("/cursos/flotacion-practica");
    expect(match?.reply).toContain("Flotación Práctica de Sulfuros");
    expect(match?.sources).toContain("/cursos");
  });

  it("responde sobre un curso específico cuando coincide por tema", () => {
    const match = retrieveCatalogAnswer("¿Cómo funciona el curso de flotación?", false, catalog);
    expect(match?.sources).toContain("/cursos/flotacion-practica");
    expect(match?.reply).toContain("Cinética, reactivos");
  });

  it("lista plantillas descargables disponibles", () => {
    const match = retrieveCatalogAnswer("¿Qué plantillas de Excel ofrece?", false, catalog);
    expect(match?.reply).toContain("Planilla de Balance de Masa");
    expect(match?.topic).toBe("templates");
  });
});

describe("followUpsFor", () => {
  it("devuelve 3 seguimientos contextuales por tema o ruta", () => {
    const byTopic = followUpsFor("courses", [], false);
    expect(byTopic).toHaveLength(3);
    expect(byTopic[0]).toMatch(/plantillas/i);

    const bySource = followUpsFor(undefined, ["/proyectos/cfd"], true);
    expect(bySource).toHaveLength(3);
    expect(bySource[0]).toMatch(/CODELCO/i);
  });

  it("infiere el tema desde la primera fuente y cae al genérico sin pistas", () => {
    for (const english of [false, true]) {
      expect(followUpsFor(undefined, ["/cursos/flotacion"], english)).toEqual(
        followUpsFor("courses", [], english),
      );
      expect(followUpsFor(undefined, ["/proyectos"], english)).toEqual(
        followUpsFor("projects", [], english),
      );
      expect(followUpsFor(undefined, ["/cv"], english)).toEqual(followUpsFor("cv", [], english));
      expect(followUpsFor(undefined, [], english)).toEqual(followUpsFor("default", [], english));
    }
  });

  it("ignora un tema desconocido y recurre a las fuentes citadas", () => {
    expect(followUpsFor("tema-inexistente", ["/cursos"], false)).toEqual(
      followUpsFor("courses", [], false),
    );
    expect(followUpsFor("experience", [], true).length).toBeLessThanOrEqual(3);
  });
});

describe("EN education queries", () => {
  it("answers study questions in English", () => {
    const answer = retrieveAnswer("Where did Pablo study?", true);
    expect(answer).toContain("Universidad de Concepción");
  });
  it("answers degree queries in English", () => {
    const answer = retrieveAnswer("his education and degrees", true);
    expect(answer).toContain("Universidad de Concepción");
  });
});
