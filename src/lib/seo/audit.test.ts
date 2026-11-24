import { describe, expect, it } from "vitest";
import { runSeoAudit, type SeoAuditInput } from "./audit";

function healthyInput(): SeoAuditInput {
  return {
    settings: {
      name: "Pablo Garrido",
      title: "Ingeniero Civil Metalúrgico",
      tagline:
        "Procesos, simulación CFD y analítica de datos aplicada a minería y metalurgia en Chile.",
      email: "pablo@example.com",
      linkedin: "https://linkedin.com/in/pablo",
      github: "https://github.com/PablesStayla",
      aboutP1: "Párrafo uno suficientemente largo sobre ingeniería civil metalúrgica.",
      aboutP2: "Párrafo dos suficientemente largo sobre simulación CFD y procesos.",
      aboutP3: "Párrafo tres suficientemente largo sobre software e inteligencia artificial.",
    },
    projects: [
      {
        id: 1,
        slug: "suite-metalurgia",
        title: "Suite de simuladores",
        summary: "Herramientas interactivas de flotación, balance de masa y Pourbaix.",
        outcome: "4 simuladores interactivos en el navegador.",
        problem: "El software metalúrgico tradicional es cerrado y costoso.",
        features: ["Cinética de flotación", "Diagrama de Pourbaix"],
        tags: ["React", "Metalurgia"],
        developmentStatus: "mvp",
        status: "published",
        featured: true,
      },
    ],
    courses: [
      {
        id: 1,
        slug: "flotacion",
        title: "Flotación Aplicada",
        summary: "Curso práctico de cinética y circuitos.",
        landingMd:
          "Descripción completa del curso con temario detallado, ejercicios reproducibles, balance de masa y criterios de diseño industrial en planta concentradora.",
        priceClp: 49900,
        status: "published",
        lessonCount: 4,
      },
    ],
    templates: [
      {
        id: 1,
        slug: "balance-dos-productos",
        title: "Planilla de Balance de Masa",
        descriptionMd:
          "Planilla verificada para calcular recuperación metalúrgica, razón de concentración y análisis de sensibilidad en circuitos de flotación.",
        priceClp: 19900,
        fileName: "balance-dos-productos.xlsx",
        status: "published",
      },
    ],
    cvCounts: {
      experience: 4,
      education: 2,
      certifications: 5,
      skills: 12,
      languages: 2,
    },
  };
}

describe("runSeoAudit", () => {
  it("devuelve puntaje 100 cuando todo el contenido publicado está completo", () => {
    const report = runSeoAudit(healthyInput());
    expect(report.score).toBe(100);
    expect(report.summary.critical).toBe(0);
    expect(report.summary.warning).toBe(0);
    expect(report.summary.ok).toBeGreaterThanOrEqual(4);
  });

  it("detecta hallazgos críticos y penaliza el puntaje", () => {
    const input = healthyInput();
    input.settings = null;
    input.projects.push({
      ...input.projects[0],
      id: 2,
      slug: "suite-metalurgia",
      outcome: "",
      tags: ["SoloUno"],
      problem: "",
      features: [],
    });
    input.courses[0].lessonCount = 0;
    input.templates[0].fileName = "";
    input.cvCounts.experience = 0;

    const report = runSeoAudit(input);
    expect(report.score).toBeLessThan(70);
    expect(report.summary.critical).toBeGreaterThanOrEqual(4);
    expect(report.findings.some((f) => f.id === "settings-missing")).toBe(true);
    expect(report.findings.some((f) => f.id === "project-duplicate-slugs")).toBe(true);
    expect(report.findings.some((f) => f.id === "course-lessons-1")).toBe(true);
    expect(report.findings.some((f) => f.id === "template-file-1")).toBe(true);
  });

  it("avisa si falta LinkedIn o ningún proyecto está destacado", () => {
    const input = healthyInput();
    if (input.settings) input.settings.linkedin = "";
    input.projects[0].featured = false;

    const report = runSeoAudit(input);
    expect(report.score).toBe(92);
    expect(report.summary.warning).toBe(2);
    expect(report.findings.some((f) => f.id === "settings-linkedin")).toBe(true);
    expect(report.findings.some((f) => f.id === "projects-featured")).toBe(true);
  });
});
