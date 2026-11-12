import type { MetadataRoute } from "next";

// El contenido editorial proviene de PostgreSQL y no debe consultarse durante
// el build de Vercel antes de aplicar migraciones y configurar el entorno.
export const dynamic = "force-dynamic";

import { contentLastModified, getPublishedCourses } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { home, cv, projects } = await contentLastModified();
  const courses = await getPublishedCourses();
  const languages = { "es-CL": SITE_URL, en: `${SITE_URL}/en`, "x-default": SITE_URL };

  return [
    { url: SITE_URL, lastModified: home, alternates: { languages } },
    { url: `${SITE_URL}/en`, lastModified: home, alternates: { languages } },
    { url: `${SITE_URL}/cv`, lastModified: cv },
    { url: `${SITE_URL}/mi-historia`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/proyectos`, lastModified: projects },
    { url: `${SITE_URL}/laboratorio` },
    { url: `${SITE_URL}/casos/analitica-industrial`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/casos/cartografia-minera`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/indicadores-mineros`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/cursos`, changeFrequency: "weekly", priority: 0.5 },
    ...courses.map((course) => ({
      url: `${SITE_URL}/cursos/${course.slug}`,
      lastModified: course.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
