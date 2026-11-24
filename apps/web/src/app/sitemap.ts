import type { MetadataRoute } from "next";
import {
  contentLastModified,
  getProjects,
  getPublishedCourses,
  getPublishedTemplates,
} from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { slugify } from "@/lib/slug";

// El contenido editorial proviene de PostgreSQL y no debe consultarse durante
// el build de Vercel antes de aplicar migraciones y configurar el entorno.
export const dynamic = "force-dynamic";

function latestDate(dates: Array<Date | null | undefined>): Date | undefined {
  let latest: Date | undefined;
  for (const date of dates) {
    if (!date) continue;
    if (!latest || date.getTime() > latest.getTime()) latest = date;
  }
  return latest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ home, cv, projects }, courses, templates, projectsList] = await Promise.all([
    contentLastModified(),
    getPublishedCourses(),
    getPublishedTemplates(),
    getProjects(),
  ]);
  const languages = { "es-CL": SITE_URL, en: `${SITE_URL}/en`, "x-default": SITE_URL };
  const coursesLastModified = latestDate([
    ...courses.map((course) => course.updatedAt),
    ...templates.map((template) => template.updatedAt),
  ]);

  return [
    {
      url: SITE_URL,
      lastModified: home,
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages },
    },
    {
      url: `${SITE_URL}/en`,
      lastModified: home,
      changeFrequency: "weekly",
      priority: 0.9,
      alternates: { languages },
    },
    {
      url: `${SITE_URL}/cv`,
      lastModified: cv,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/proyectos`,
      lastModified: projects,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/cursos`,
      lastModified: coursesLastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/privacidad`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    ...projectsList.map((project) => ({
      url: `${SITE_URL}/proyectos/${project.slug || slugify(project.title)}`,
      lastModified: projects,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...courses.map((course) => ({
      url: `${SITE_URL}/cursos/${course.slug}`,
      lastModified: course.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
