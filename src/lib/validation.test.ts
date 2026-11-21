import { describe, expect, it } from "vitest";
import {
  certificationSchema,
  changePasswordSchema,
  courseSchema,
  educationSchema,
  experienceSchema,
  languageSchema,
  lessonSchema,
  messageIdSchema,
  projectSchema,
  settingsSchema,
  skillSchema,
  templateSchema,
} from "./validation";

const baseProject = {
  title: "Título",
  category: "Categoría",
  year: "2026",
  summary: "Resumen",
  tags: ["a", "b"],
  featured: false,
  sortOrder: 0,
};

describe("projectSchema", () => {
  it("acepta un proyecto válido", () => {
    expect(projectSchema.safeParse(baseProject).success).toBe(true);
  });
  it("rechaza el título vacío", () => {
    const parsed = projectSchema.safeParse({ ...baseProject, title: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("title");
  });
  it("rechaza más de 50 etiquetas", () => {
    const parsed = projectSchema.safeParse({
      ...baseProject,
      tags: Array(51).fill("x"),
    });
    expect(parsed.success).toBe(false);
  });
  it("acepta campos extendidos de ficha de producto MVP", () => {
    const parsed = projectSchema.safeParse({
      ...baseProject,
      slug: "mi-producto-mvp",
      problem: "Problema técnico resuelto",
      features: ["Característica 1", "Característica 2"],
      demoUrl: "https://demo.example.com",
      repoUrl: "https://github.com/PablesStayla/repo",
      developmentStatus: "mvp",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.slug).toBe("mi-producto-mvp");
      expect(parsed.data.features).toHaveLength(2);
      expect(parsed.data.developmentStatus).toBe("mvp");
    }
  });
  it("asigna valores por defecto a campos de producto no proporcionados", () => {
    const parsed = projectSchema.safeParse(baseProject);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.slug).toBe("");
      expect(parsed.data.problem).toBe("");
      expect(parsed.data.features).toEqual([]);
      expect(parsed.data.developmentStatus).toBe("completado");
    }
  });
});

const baseExperience = {
  period: "2026",
  role: "Rol",
  company: "Empresa",
  highlights: ["uno"],
  sortOrder: 0,
};

describe("experienceSchema", () => {
  it("acepta una experiencia válida", () => {
    expect(experienceSchema.safeParse(baseExperience).success).toBe(true);
  });
  it("rechaza el rol vacío", () => {
    const parsed = experienceSchema.safeParse({ ...baseExperience, role: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("role");
  });
  it("rechaza campos con solo espacios (nonEmptyString)", () => {
    const parsedRole = experienceSchema.safeParse({ ...baseExperience, role: "   " });
    expect(parsedRole.success).toBe(false);
    expect(parsedRole.error?.issues[0].path).toContain("role");
    const parsedCompany = experienceSchema.safeParse({ ...baseExperience, company: "   \t  " });
    expect(parsedCompany.success).toBe(false);
    expect(parsedCompany.error?.issues[0].path).toContain("company");
  });
  it("recorta espacios sobrantes antes de validar", () => {
    const parsed = experienceSchema.safeParse({
      ...baseExperience,
      period: "  2026  ",
      role: "  Rol  ",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.period).toBe("2026");
    expect(parsed.data?.role).toBe("Rol");
  });
});

const baseEducation = {
  period: "2026",
  degree: "Título",
  school: "Escuela",
  note: "",
  sortOrder: 0,
};

describe("educationSchema", () => {
  it("acepta una educación válida", () => {
    expect(educationSchema.safeParse(baseEducation).success).toBe(true);
  });
  it("rechaza el título vacío", () => {
    const parsed = educationSchema.safeParse({ ...baseEducation, degree: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("degree");
  });
});

describe("certificationSchema", () => {
  it("acepta una certificación válida", () => {
    expect(certificationSchema.safeParse({ name: "Cert", sortOrder: 0 }).success).toBe(true);
  });
  it("rechaza el nombre vacío", () => {
    expect(certificationSchema.safeParse({ name: "", sortOrder: 0 }).success).toBe(false);
  });
});

describe("languageSchema", () => {
  it("acepta un idioma válido", () => {
    expect(
      languageSchema.safeParse({ name: "Español", level: "Nativo", sortOrder: 0 }).success,
    ).toBe(true);
  });
  it("rechaza el nombre vacío", () => {
    expect(languageSchema.safeParse({ name: "", level: "Nativo", sortOrder: 0 }).success).toBe(
      false,
    );
  });
});

describe("skillSchema", () => {
  it("acepta una skill válida", () => {
    expect(skillSchema.safeParse({ kind: "software", name: "Python", sortOrder: 0 }).success).toBe(
      true,
    );
  });
  it("rechaza un kind inválido", () => {
    expect(skillSchema.safeParse({ kind: "otro", name: "Python", sortOrder: 0 }).success).toBe(
      false,
    );
  });
});

describe("settingsSchema", () => {
  const baseSettings = {
    name: "N",
    title: "T",
    tagline: "L",
    location: "L",
    email: "a@b.cl",
    linkedin: "L",
    github: "G",
    availability: "A",
    aboutHeading: "H",
    aboutP1: "P1",
    aboutP2: "P2",
    aboutP3: "P3",
  };
  it("acepta ajustes válidos", () => {
    expect(settingsSchema.safeParse(baseSettings).success).toBe(true);
  });
  it("rechaza el email inválido", () => {
    expect(settingsSchema.safeParse({ ...baseSettings, email: "no-es-un-email" }).success).toBe(
      false,
    );
  });
});

describe("changePasswordSchema", () => {
  it("acepta una contraseña nueva válida", () => {
    expect(changePasswordSchema.safeParse({ current: "actual", next: "nueva1234" }).success).toBe(
      true,
    );
  });
  it("rechaza la contraseña nueva demasiado corta", () => {
    expect(changePasswordSchema.safeParse({ current: "actual", next: "corta" }).success).toBe(
      false,
    );
  });
  it("rechaza la contraseña actual vacía", () => {
    expect(changePasswordSchema.safeParse({ current: "", next: "nueva1234" }).success).toBe(false);
  });
});

// ── Cursos, lecciones y plantillas ──────────────────────────────────────────

const baseCourse = {
  slug: "fundamentos-de-flotacion",
  title: "Fundamentos de flotación",
  summary: "Resumen del curso",
  landingMd: "## Ficha de venta",
  priceClp: 49990,
};

describe("courseSchema", () => {
  it("acepta un curso válido y aplica los valores por defecto", () => {
    const parsed = courseSchema.safeParse(baseCourse);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.status).toBe("draft");
    expect(parsed.data?.sortOrder).toBe(0);
  });
  it("rechaza un slug con mayúsculas y ñ", () => {
    const parsed = courseSchema.safeParse({ ...baseCourse, slug: "Mayúsculas y ñ" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("slug");
  });
  it("rechaza un slug con espacios", () => {
    const parsed = courseSchema.safeParse({ ...baseCourse, slug: "con espacios" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("slug");
  });
  it("rechaza un precio negativo", () => {
    const parsed = courseSchema.safeParse({ ...baseCourse, priceClp: -1 });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("priceClp");
  });
  it("rechaza un precio no entero", () => {
    const parsed = courseSchema.safeParse({ ...baseCourse, priceClp: 49990.5 });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("priceClp");
  });
});

const baseLesson = {
  slug: "introduccion",
  title: "Introducción",
  contentMd: "## Contenido",
};

describe("lessonSchema", () => {
  it("acepta una lección válida y aplica el orden por defecto", () => {
    const parsed = lessonSchema.safeParse(baseLesson);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.sortOrder).toBe(0);
  });
  it("rechaza el contenido vacío", () => {
    const parsed = lessonSchema.safeParse({ ...baseLesson, contentMd: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("contentMd");
  });
});

const baseTemplate = {
  slug: "balance-de-masa",
  title: "Balance de masa",
  descriptionMd: "Plantilla de balance de masa",
  priceClp: 9990,
  fileName: "balance-masa.xlsx",
};

describe("templateSchema", () => {
  it("acepta una plantilla válida y aplica los valores por defecto", () => {
    const parsed = templateSchema.safeParse(baseTemplate);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.status).toBe("draft");
    expect(parsed.data?.sortOrder).toBe(0);
  });
  it("rechaza el nombre de archivo vacío", () => {
    const parsed = templateSchema.safeParse({ ...baseTemplate, fileName: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].path).toContain("fileName");
  });
});

describe("messageIdSchema", () => {
  it("acepta identificadores enteros positivos (texto o número)", () => {
    for (const valid of ["1", "42", 42, "  7  "]) {
      const parsed = messageIdSchema.safeParse(valid);
      expect(parsed.success).toBe(true);
      expect(parsed.data).toBe(Number(valid));
    }
  });

  it("rechaza vacío, no numérico, cero, negativos, decimales y desbordamiento int4", () => {
    for (const invalid of ["", "   ", "abc", "0", "-3", "1.5", null, undefined, "999999999999"]) {
      expect(messageIdSchema.safeParse(invalid).success).toBe(false);
    }
  });
});
