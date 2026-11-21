import { describe, expect, it } from "vitest";
import { retrieveAnswer } from "./answer";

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
  it("tutor: flotación con contenido metalúrgico real", () => {
    const answer = retrieveAnswer("Explícame la flotación por espumas", false);
    expect(answer).toContain("colector");
    expect(answer).toContain("R = R∞");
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
  it("responde a saludos y preguntas sugeridas de cada sección", () => {
    expect(retrieveAnswer("Hola", false)).toContain("Pablo Garrido");
    expect(retrieveAnswer("Háblame de la simulación CFD en minería", false)).toContain(
      "ANSYS Fluent",
    );
    expect(retrieveAnswer("¿Qué certificaciones tiene?", false)).toContain("Lean Six Sigma");
    expect(retrieveAnswer("¿Qué cursos tiene publicados?", false)).toContain(
      "Fundamentos de flotación",
    );
    expect(retrieveAnswer("¿Qué experimentos intenta en el laboratorio?", false)).toContain(
      "/laboratorio",
    );
  });
});
