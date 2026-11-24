import { describe, expect, it } from "vitest";
import {
  fallbackCertifications,
  fallbackCourseBySlug,
  fallbackEducation,
  fallbackExperience,
  fallbackLanguages,
  fallbackProjectBySlug,
  fallbackProjects,
  fallbackPublishedCourses,
  fallbackPublishedTemplates,
  isUnconfiguredDatabaseError,
} from "./fallback-content";

describe("isUnconfiguredDatabaseError", () => {
  it("detecta el error de DATABASE_URL ausente cuando no hay variable configurada", () => {
    const err = new Error("DATABASE_URL (PostgreSQL/Supabase) es obligatoria.");
    expect(isUnconfiguredDatabaseError(err, undefined)).toBe(true);
    expect(isUnconfiguredDatabaseError(err, "")).toBe(true);
  });

  it("devuelve false si DATABASE_URL está configurada o si el error es otro fallo de BD", () => {
    const dbDown = new Error("BD no disponible");
    const missingEnv = new Error("DATABASE_URL es obligatoria.");
    expect(isUnconfiguredDatabaseError(dbDown, undefined)).toBe(false);
    expect(isUnconfiguredDatabaseError(missingEnv, "postgres://user:pass@host/db")).toBe(false);
  });
});

describe("contenido editorial de respaldo sin BD", () => {
  it("expone los proyectos con slugs válidos y resolución por slug", () => {
    const items = fallbackProjects();
    expect(items.length).toBeGreaterThanOrEqual(8);
    expect(fallbackProjectBySlug("analitica-procesos-industriales")?.title).toContain("Analítica");
    expect(
      fallbackProjectBySlug("simulacion-metalurgica-flotacion-pourbaix")?.features.length,
    ).toBe(4);
    expect(fallbackProjectBySlug("inexistente")).toBeNull();
  });

  it("expone experiencia, educación, certificaciones e idiomas completos", () => {
    const expItems = fallbackExperience();
    const educationItems = fallbackEducation();
    const certs = fallbackCertifications();
    expect(expItems.length).toBeGreaterThanOrEqual(3);
    expect(educationItems.length).toBeGreaterThanOrEqual(3);
    expect(educationItems.every((item) => item.note.trim().length > 20)).toBe(true);
    const combinedText = JSON.stringify({ expItems, educationItems }).toLowerCase();
    expect(combinedText).not.toMatch(/mag[ií]ster|beca|voluntari|clandestin|botiller/);
    expect(certs.length).toBeGreaterThanOrEqual(9);
    expect(JSON.stringify(certs)).not.toMatch(/ID:/);
    expect(fallbackLanguages().length).toBe(2);
  });

  it("expone solo cursos y plantillas publicados, nunca borradores", () => {
    const courses = fallbackPublishedCourses();
    expect(courses.length).toBeGreaterThan(0);
    expect(courses.every((course) => course.status === "published")).toBe(true);
    expect(fallbackCourseBySlug("fundamentos-de-flotacion")?.status).toBe("published");
    expect(fallbackCourseBySlug("curso-borrador")).toBeUndefined();

    const templates = fallbackPublishedTemplates();
    expect(templates.length).toBeGreaterThan(0);
    expect(templates.every((template) => template.status === "published")).toBe(true);
  });
});
