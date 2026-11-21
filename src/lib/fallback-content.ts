import type * as t from "@/db/schema";
import {
  certifications as seedCertifications,
  seedCourses,
  education as seedEducation,
  experience as seedExperience,
  languages as seedLanguages,
  projects as seedProjects,
  seedTemplates,
} from "@/lib/content";
import { slugify } from "@/lib/slug";

type CourseRow = typeof t.courses.$inferSelect;
type TemplateRow = typeof t.templates.$inferSelect;

type PublicProject = {
  id: number;
  slug: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  outcome: string;
  problem: string;
  features: string[];
  demoUrl: string;
  repoUrl: string;
  developmentStatus: string;
  tags: string[];
  featured: boolean;
  sortOrder: number;
};

type PublicExperience = {
  id: number;
  period: string;
  role: string;
  company: string;
  highlights: string[];
  responsibilities: string[];
  achievements: string[];
  skillsUsed: string[];
  sortOrder: number;
};

type PublicEducation = {
  id: number;
  period: string;
  degree: string;
  school: string;
  note: string;
  sortOrder: number;
};

const FALLBACK_DATE = new Date("2026-01-01T00:00:00.000Z");

/**
 * Distingue un entorno sin DATABASE_URL configurada (vista previa / desarrollo
 * sin Postgres) de un fallo real de conexión con una BD configurada.
 */
export function isUnconfiguredDatabaseError(
  error: unknown,
  databaseUrl: string | undefined = process.env.DATABASE_URL,
): boolean {
  if (databaseUrl && databaseUrl.trim().length > 0) return false;
  return error instanceof Error && error.message.includes("DATABASE_URL");
}

function projectMetaDefaults(project: (typeof seedProjects)[number]) {
  return {
    outcome: project.outcome ?? "",
    problem: project.problem ?? "",
    features: project.features ?? [],
    demoUrl: project.demoUrl ?? "",
  };
}

function toPublicProject(project: (typeof seedProjects)[number], index: number): PublicProject {
  return {
    id: index + 1,
    slug: project.slug || slugify(project.title),
    title: project.title,
    category: project.category,
    year: project.year,
    summary: project.summary,
    ...projectMetaDefaults(project),
    repoUrl: project.repoUrl ?? "",
    developmentStatus: project.developmentStatus ?? "completado",
    tags: project.tags,
    featured: project.featured,
    sortOrder: index,
  };
}

export function fallbackProjects(): PublicProject[] {
  return seedProjects.map(toPublicProject);
}

export function fallbackProjectBySlug(slug: string): PublicProject | null {
  return fallbackProjects().find((project) => project.slug === slug) ?? null;
}

export function fallbackExperience(): PublicExperience[] {
  return seedExperience.map((item, index) => ({
    id: index + 1,
    period: item.period,
    role: item.role,
    company: item.company,
    highlights: item.highlights,
    responsibilities: item.responsibilities ?? [],
    achievements: item.achievements ?? [],
    skillsUsed: item.skillsUsed ?? [],
    sortOrder: index,
  }));
}

export function fallbackEducation(): PublicEducation[] {
  return seedEducation.map((item, index) => ({
    id: index + 1,
    period: item.period,
    degree: item.degree,
    school: item.school,
    note: item.note,
    sortOrder: index,
  }));
}

export function fallbackCertifications(): string[] {
  return [...seedCertifications];
}

export function fallbackLanguages(): { name: string; level: string }[] {
  return seedLanguages.map((language) => ({ name: language.name, level: language.level }));
}

export function fallbackPublishedCourses(): CourseRow[] {
  return seedCourses
    .filter((course) => course.status === "published")
    .map((course, index) => ({
      id: index + 1,
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      landingMd: course.landingMd,
      priceClp: course.priceClp,
      status: course.status,
      sortOrder: index,
      publishAt: null,
      deletedAt: null,
      createdAt: FALLBACK_DATE,
      updatedAt: FALLBACK_DATE,
    }));
}

export function fallbackCourseBySlug(slug: string): CourseRow | undefined {
  return fallbackPublishedCourses().find((course) => course.slug === slug);
}

export function fallbackPublishedTemplates(): TemplateRow[] {
  return seedTemplates
    .filter((template) => template.status === "published")
    .map((template, index) => ({
      id: index + 1,
      slug: template.slug,
      title: template.title,
      descriptionMd: template.descriptionMd,
      priceClp: template.priceClp,
      fileName: template.fileName,
      status: template.status,
      sortOrder: index,
      publishAt: null,
      deletedAt: null,
      createdAt: FALLBACK_DATE,
      updatedAt: FALLBACK_DATE,
    }));
}
