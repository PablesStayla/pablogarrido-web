import { describe, expect, it } from "vitest";
import { type CorpusRows, mapRowsToCorpus } from "@/lib/assistant/corpus-db";
import { seedCourses, seedTemplates, projects as staticProjects } from "@/lib/content";

const EMPTY: CorpusRows = {
  settings: null,
  experience: [],
  education: [],
  certifications: [],
  skills: [],
  languages: [],
  projects: [],
  courses: [],
  templates: [],
};

const NOW = new Date();

function dbRows(): CorpusRows {
  return {
    ...EMPTY,
    experience: [
      {
        id: 1,
        period: "2021–2026",
        role: "Rol DB",
        company: "ACME SA",
        highlights: ["uno"],
        responsibilities: [],
        achievements: [],
        skillsUsed: [],
        sortOrder: 0,
        deletedAt: null,
      },
    ],
    projects: [
      {
        id: 1,
        slug: "proyecto-db",
        title: "Proyecto DB",
        category: "Cat",
        year: "2026",
        summary: "Resumen del proyecto DB",
        outcome: "",
        problem: "",
        features: [],
        demoUrl: "",
        repoUrl: "",
        developmentStatus: "completado",
        tags: ["x"],
        featured: false,
        status: "published",
        publishAt: null,
        deletedAt: null,
        sortOrder: 0,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  };
}

describe("corpus-db (mapper puro rows → chunks)", () => {
  it("sin filas en BD produce el mismo corpus que las semillas estáticas", () => {
    const chunks = mapRowsToCorpus(EMPTY);
    const kinds = new Set(chunks.map((c) => c.kind));
    for (const kind of [
      "sitio",
      "sobre-mi",
      "experiencia",
      "proyecto",
      "cv",
      "contacto",
      "fundamentos",
    ]) {
      expect(kinds).toContain(kind);
    }
    expect(chunks.some((c) => c.kind === "proyecto" && c.title === staticProjects[0].title)).toBe(
      true,
    );
  });

  it("cuando la BD tiene filas, manda sobre las semillas en secciones portadas", () => {
    const chunks = mapRowsToCorpus(dbRows());
    const bodies = chunks.map((c) => c.body).join("\n");
    expect(bodies).toContain("ACME SA");
    expect(chunks.some((c) => c.kind === "proyecto" && c.title === "Proyecto DB")).toBe(true);
    expect(chunks.every((c) => c.title !== staticProjects[0].title)).toBe(true);
  });

  it("respeta drafts: oculta semillas del mismo slug y muestra publicadas de BD", () => {
    const chunks = mapRowsToCorpus({
      ...EMPTY,
      courses: [
        {
          id: 1,
          slug: seedCourses[0].slug,
          title: seedCourses[0].title,
          summary: "Semilla ocultada por draft en BD",
          landingMd: "",
          priceClp: 1,
          status: "draft",
          publishAt: null,
          deletedAt: null,
          sortOrder: 0,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
    });
    expect(
      chunks.filter((c) => c.kind === "curso" && c.locator.endsWith(seedCourses[0].slug)),
    ).toHaveLength(0);
  });

  it("mantiene semillas publicadas cuyo slug no está en BD, más publicadas de BD", () => {
    const published = seedCourses.filter((c) => c.status === "published");
    const chunks = mapRowsToCorpus({
      ...EMPTY,
      courses: [
        {
          id: 9,
          slug: "curso-nuevo-db",
          title: "Curso Nuevo DB",
          summary: "Curso nuevo publicado desde el panel",
          landingMd: "",
          priceClp: 1000,
          status: "published",
          publishAt: null,
          deletedAt: null,
          sortOrder: 0,
          createdAt: NOW,
          updatedAt: NOW,
        },
      ],
    });
    const cursoLocators = chunks.filter((c) => c.kind === "curso").map((c) => c.locator);
    for (const course of published) expect(cursoLocators).toContain(`/cursos/${course.slug}`);
    expect(cursoLocators).toContain("/cursos/curso-nuevo-db");
  });

  it("el merge de plantillas funciona igual que el de cursos", () => {
    const published = seedTemplates.filter((t) => t.status === "published");
    const chunks = mapRowsToCorpus(EMPTY);
    const plantillaTitles = chunks.filter((c) => c.kind === "plantilla").map((c) => c.title);
    for (const template of published) {
      expect(plantillaTitles).toContain(`Plantilla: ${template.title}`);
    }
  });

  it("settings en BD sobreescribe nombre, correo y disponibilidad", () => {
    const chunks = mapRowsToCorpus({
      ...EMPTY,
      settings: {
        id: 1,
        name: "Nombre DB",
        title: "Título DB",
        tagline: "Tagline DB",
        location: "Locación DB",
        email: "db@example.com",
        linkedin: "https://linkedin.com/in/db",
        github: "https://github.com/db",
        availability: "Disponibilidad DB",
        aboutHeading: "Sobre mí DB",
        aboutP1: "Párrafo uno DB",
        aboutP2: "Párrafo dos DB",
        aboutP3: "Párrafo tres DB",
        updatedAt: NOW,
      },
    });
    const joined = chunks.map((c) => c.body).join("\n");
    expect(joined).toContain("Nombre DB");
    expect(joined).toContain("db@example.com");
    expect(joined).toContain("Sobre mí DB");
    expect(joined).toContain("Disponibilidad DB");
  });

  it("excluye proyectos en papelera, borradores y programados a futuro", () => {
    const base = dbRows().projects[0];
    const chunks = mapRowsToCorpus({
      ...EMPTY,
      projects: [
        { ...base, id: 1, title: "Público", deletedAt: null },
        { ...base, id: 2, title: "Papelera", deletedAt: new Date() },
        { ...base, id: 3, title: "Borrador", status: "draft" },
        { ...base, id: 4, title: "Programado", publishAt: new Date(Date.now() + 86_400_000) },
      ],
    });
    const titles = chunks.filter((c) => c.kind === "proyecto").map((c) => c.title);
    expect(titles).toContain("Público");
    expect(titles).not.toContain("Papelera");
    expect(titles).not.toContain("Borrador");
    expect(titles).not.toContain("Programado");
  });

  it("ningún chunk duplica (kind, locator, title)", () => {
    const chunks = mapRowsToCorpus(dbRows());
    const keys = chunks.map((c) => `${c.kind}|${c.locator}|${c.title}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
