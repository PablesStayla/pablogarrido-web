import { and, asc, eq, isNull, max } from "drizzle-orm";
import { cache } from "react";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { about, skills as seedSkills, site } from "@/lib/content";
import { cachePublic, PUBLIC_DATA_TTL, visibleNowFilter } from "@/lib/data/shared";
import {
  fallbackCertifications,
  fallbackEducation,
  fallbackExperience,
  fallbackLanguages,
  fallbackProjectBySlug,
  fallbackProjects,
  isUnconfiguredDatabaseError,
} from "@/lib/fallback-content";
import { quiet } from "@/lib/log";
import { slugify } from "@/lib/slug";

export type SiteSettings = {
  name: string;
  title: string;
  tagline: string;
  location: string;
  email: string;
  linkedin: string;
  github: string;
  availability: string;
  aboutHeading: string;
  aboutParagraphs: string[];
};

export type PublicProject = {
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

export type PublicExperience = {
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

export type PublicEducation = {
  id: number;
  period: string;
  degree: string;
  school: string;
  note: string;
  sortOrder: number;
};

type ProjectRow = typeof t.projects.$inferSelect;
type ExperienceRow = typeof t.experience.$inferSelect;

function mapProjectRow(row: ProjectRow): PublicProject {
  return {
    id: row.id,
    slug: row.slug || slugify(row.title),
    title: row.title,
    category: row.category,
    year: row.year,
    summary: row.summary,
    outcome: row.outcome,
    problem: row.problem,
    features: row.features,
    demoUrl: row.demoUrl,
    repoUrl: row.repoUrl,
    developmentStatus: row.developmentStatus,
    tags: row.tags,
    featured: row.featured,
    sortOrder: row.sortOrder,
  };
}

function mapExperienceRow(row: ExperienceRow): PublicExperience {
  return {
    id: row.id,
    period: row.period,
    role: row.role,
    company: row.company,
    highlights: row.highlights,
    responsibilities: row.responsibilities ?? [],
    achievements: row.achievements ?? [],
    skillsUsed: row.skillsUsed ?? [],
    sortOrder: row.sortOrder,
  };
}

function fallbackSettings(): SiteSettings {
  return {
    ...site,
    aboutHeading: about.heading,
    aboutParagraphs: about.paragraphs,
  };
}

const settingsQuery = cachePublic(
  async (): Promise<SiteSettings | null> => {
    const db = await getDb();
    const row = (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1))[0];
    if (!row) return null;
    return {
      name: row.name,
      title: row.title,
      tagline: row.tagline,
      location: row.location,
      email: row.email,
      linkedin: row.linkedin,
      github: row.github,
      availability: row.availability,
      aboutHeading: row.aboutHeading,
      aboutParagraphs: [row.aboutP1, row.aboutP2, row.aboutP3].filter(Boolean),
    };
  },
  ["settings"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["settings"] },
);

export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const row = await settingsQuery();
    return row ?? fallbackSettings();
  } catch (error) {
    if (!isUnconfiguredDatabaseError(error)) quiet(error, "getSettings");
    return fallbackSettings();
  }
});

const projectsQuery = cachePublic(async () => getProjectsFromDb(await getDb()), ["projects"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["projects"],
});

export const getProjects = cache(async (): Promise<PublicProject[]> => {
  try {
    return await projectsQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackProjects();
    quiet(error, "getProjects");
    return [];
  }
});

/** Consulta de proyectos sin caché: inyectable para pruebas. */
export async function getProjectsFromDb(db: Db): Promise<PublicProject[]> {
  const rows = await db
    .select()
    .from(t.projects)
    .where(visibleNowFilter(t.projects.status, t.projects.deletedAt, t.projects.publishAt))
    .orderBy(asc(t.projects.sortOrder), asc(t.projects.id));
  return rows.map(mapProjectRow);
}

/** Consulta de un proyecto individual por slug. */
export const getProjectBySlug = cache(async (slug: string): Promise<PublicProject | null> => {
  try {
    return await getProjectBySlugFromDb(await getDb(), slug);
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackProjectBySlug(slug);
    quiet(error, `getProjectBySlug:${slug}`);
    return null;
  }
});

export async function getProjectBySlugFromDb(db: Db, slug: string): Promise<PublicProject | null> {
  const rows = await db
    .select()
    .from(t.projects)
    .where(
      and(
        eq(t.projects.slug, slug),
        visibleNowFilter(t.projects.status, t.projects.deletedAt, t.projects.publishAt),
      ),
    )
    .limit(1);
  const row = rows[0];
  return row ? mapProjectRow(row) : null;
}

const experienceQuery = cachePublic(
  async () => getExperienceFromDb(await getDb()),
  ["experience"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["experience"] },
);

export const getExperience = cache(async (): Promise<PublicExperience[]> => {
  try {
    return await experienceQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackExperience();
    quiet(error, "getExperience");
    return [];
  }
});

/** Consulta de experiencia sin caché: inyectable para pruebas. */
export async function getExperienceFromDb(db: Db): Promise<PublicExperience[]> {
  const rows = await db
    .select()
    .from(t.experience)
    .where(isNull(t.experience.deletedAt))
    .orderBy(asc(t.experience.sortOrder), asc(t.experience.id));
  return rows.map(mapExperienceRow);
}

const educationQuery = cachePublic(async () => getEducationFromDb(await getDb()), ["education"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["education"],
});

export const getEducation = cache(async (): Promise<PublicEducation[]> => {
  try {
    return await educationQuery();
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackEducation();
    quiet(error, "getEducation");
    return [];
  }
});

/** Consulta de educación sin caché: inyectable para pruebas. */
export async function getEducationFromDb(db: Db): Promise<PublicEducation[]> {
  return db
    .select()
    .from(t.education)
    .where(isNull(t.education.deletedAt))
    .orderBy(asc(t.education.sortOrder), asc(t.education.id));
}

const certificationsQuery = cachePublic(
  async () => getCertificationsFromDb(await getDb()),
  ["certifications"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["certifications"] },
);

export const getCertifications = cache(async (): Promise<string[]> => {
  try {
    const rows = await certificationsQuery();
    return rows.map((row) => row.name);
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackCertifications();
    quiet(error, "getCertifications");
    return [];
  }
});

/** Consulta de certificaciones sin caché: inyectable para pruebas. */
export async function getCertificationsFromDb(db: Db): Promise<{ name: string }[]> {
  return db
    .select()
    .from(t.certifications)
    .where(isNull(t.certifications.deletedAt))
    .orderBy(asc(t.certifications.sortOrder), asc(t.certifications.id));
}

const skillsQuery = cachePublic(async () => getSkillsFromDb(await getDb()), ["skills"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["skills"],
});

export const getSkills = cache(async (): Promise<{ software: string[]; areas: string[] }> => {
  try {
    const rows = await skillsQuery();
    return {
      software: rows.filter((r) => r.kind === "software").map((r) => r.name),
      areas: rows.filter((r) => r.kind === "area").map((r) => r.name),
    };
  } catch (error) {
    if (!isUnconfiguredDatabaseError(error)) quiet(error, "getSkills");
    return seedSkills;
  }
});

/** Consulta de skills sin caché: inyectable para pruebas. */
export async function getSkillsFromDb(db: Db): Promise<{ kind: string; name: string }[]> {
  return db
    .select()
    .from(t.skills)
    .where(isNull(t.skills.deletedAt))
    .orderBy(asc(t.skills.sortOrder), asc(t.skills.id));
}

const languagesQuery = cachePublic(async () => getLanguagesFromDb(await getDb()), ["languages"], {
  revalidate: PUBLIC_DATA_TTL,
  tags: ["languages"],
});

export const getLanguages = cache(async (): Promise<{ name: string; level: string }[]> => {
  try {
    const rows = await languagesQuery();
    return rows.map((row) => ({ name: row.name, level: row.level }));
  } catch (error) {
    if (isUnconfiguredDatabaseError(error)) return fallbackLanguages();
    quiet(error, "getLanguages");
    return [];
  }
});

/** Consulta de idiomas sin caché: inyectable para pruebas. */
export async function getLanguagesFromDb(db: Db): Promise<{ name: string; level: string }[]> {
  return db
    .select()
    .from(t.languages)
    .where(isNull(t.languages.deletedAt))
    .orderBy(asc(t.languages.sortOrder), asc(t.languages.id));
}

function resolveLastModified(
  settingsUpdated: Date | undefined,
  projectsUpdated: Date | null | undefined,
): { home?: Date; cv?: Date; projects?: Date } {
  if (!settingsUpdated && !projectsUpdated) return {};
  return {
    home: settingsUpdated,
    cv: settingsUpdated,
    projects: projectsUpdated ?? settingsUpdated,
  };
}

const lastModifiedQuery = cachePublic(
  async () => {
    const db = await getDb();
    const [settingsRows, projectRows] = await Promise.all([
      db
        .select({ updatedAt: t.settings.updatedAt })
        .from(t.settings)
        .where(eq(t.settings.id, 1))
        .limit(1),
      db
        .select({ value: max(t.projects.updatedAt) })
        .from(t.projects)
        .where(isNull(t.projects.deletedAt)),
    ]);
    return resolveLastModified(settingsRows[0]?.updatedAt, projectRows[0]?.value);
  },
  ["content-last-modified"],
  { revalidate: PUBLIC_DATA_TTL, tags: ["settings", "projects"] },
);

/** Última modificación real por zona del sitio (undefined si la BD no responde). */
export const contentLastModified = cache(async () => {
  try {
    return await lastModifiedQuery();
  } catch (error) {
    quiet(error, "contentLastModified");
    return {};
  }
});
