import { describe, expect, it } from "vitest";
import {
  COMPLEMENTARY_ACTIVITIES,
  COMPLEMENTARY_CATEGORIES,
  categoryLabel,
  collectSkillIndex,
  filterComplementaryActivities,
  summarizeComplementaryStats,
} from "@/lib/cv-complementary";

describe("actividades complementarias del CV", () => {
  it("contiene las 12 actividades académicas y complementarias con todos sus bloques", () => {
    expect(COMPLEMENTARY_ACTIVITIES).toHaveLength(12);
    for (const item of COMPLEMENTARY_ACTIVITIES) {
      expect(item.functions.length).toBeGreaterThanOrEqual(2);
      expect(item.achievements.length).toBeGreaterThanOrEqual(2);
      expect(item.technicalSkills.length).toBeGreaterThanOrEqual(2);
      expect(item.softSkills.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("excluye voluntariado, apoyo comercial, nombres de docentes, folios y conteo de inscritos", () => {
    const serialized = JSON.stringify(COMPLEMENTARY_ACTIVITIES).toLowerCase();
    expect(serialized).not.toMatch(/voluntari/);
    expect(serialized).not.toMatch(/comunitarios del sur/);
    expect(serialized).not.toMatch(/clandestino/);
    expect(serialized).not.toMatch(/botiller/);
    expect(serialized).not.toMatch(/prof\./);
    expect(serialized).not.toMatch(/2026\/026/);
    expect(serialized).not.toMatch(/probidad/);
    expect(serialized).not.toMatch(/141 estudiantes/);
    expect(serialized).not.toMatch(/46 estudiantes/);
  });

  it("filtra correctamente por categoría y por habilidad técnica o blanda", () => {
    const docencia = filterComplementaryActivities(COMPLEMENTARY_ACTIVITIES, {
      category: "docencia",
      skillKind: "technical",
      skill: null,
    });
    expect(docencia).toHaveLength(5);
    expect(docencia.every((item) => Boolean(item.courseCode))).toBe(true);

    const byTechSkill = filterComplementaryActivities(COMPLEMENTARY_ACTIVITIES, {
      category: "all",
      skillKind: "technical",
      skill: "Balances metalúrgicos",
    });
    expect(byTechSkill.map((item) => item.id)).toEqual([
      "concentracion-542335",
      "flotacion-542401",
    ]);

    const bySoftSkill = filterComplementaryActivities(COMPLEMENTARY_ACTIVITIES, {
      category: "gobernanza",
      skillKind: "soft",
      skill: "Liderazgo imparcial",
    });
    expect(bySoftSkill.map((item) => item.id)).toEqual(["tricel-dimet"]);
  });

  it("agrega índices de habilidades ordenados por frecuencia y calcula métricas de resumen", () => {
    const index = collectSkillIndex(COMPLEMENTARY_ACTIVITIES);
    expect(index.technical.length).toBeGreaterThan(20);
    expect(index.soft.length).toBeGreaterThan(20);
    expect(index.soft[0].count).toBeGreaterThanOrEqual(index.soft[index.soft.length - 1].count);

    const stats = summarizeComplementaryStats(COMPLEMENTARY_ACTIVITIES);
    expect(stats.totalActivities).toBe(12);
    expect(stats.teachingCourses).toBe(5);
    expect(stats.categoriesCovered).toBe(4);
    expect(stats.uniqueTechnicalSkills).toBe(index.technical.length);
    expect(stats.uniqueSoftSkills).toBe(index.soft.length);
  });

  it("devuelve etiquetas legibles para todas las categorías definidas", () => {
    for (const category of COMPLEMENTARY_CATEGORIES) {
      expect(categoryLabel(category.id)).toBe(category.shortLabel);
    }
  });
});
