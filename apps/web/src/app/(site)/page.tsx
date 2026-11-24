import type { Metadata } from "next";
import { Portfolio } from "@/components/portfolio";
import { previousAboutSeed, about as seededAbout } from "@/lib/content";
import { getExperience, getProjects, getSettings } from "@/lib/data";
import { es } from "@/lib/i18n/es";
import { slugify } from "@/lib/slug";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;
export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    languages: { "es-CL": "/", en: "/en", "x-default": "/" },
  },
};

function resolveAboutCopy(settings: Awaited<ReturnType<typeof getSettings>>) {
  // Actualizar solo el texto semilla: los cambios propios hechos desde Ajustes conservan prioridad.
  const isSeedAbout = [previousAboutSeed, seededAbout].some(
    (seed) =>
      settings.aboutHeading === seed.heading &&
      settings.aboutParagraphs.length === seed.paragraphs.length &&
      settings.aboutParagraphs.every((paragraph, index) => paragraph === seed.paragraphs[index]),
  );
  const customParagraphs =
    settings.aboutParagraphs.length > 0 ? settings.aboutParagraphs : es.about.paragraphs;
  return {
    eyebrow: es.about.eyebrow,
    anchor: es.about.anchor,
    cta: es.about.cta,
    heading: isSeedAbout ? es.about.heading : settings.aboutHeading || es.about.heading,
    paragraphs: isSeedAbout ? es.about.paragraphs : customParagraphs,
  };
}

export default async function HomePage() {
  const [settings, projects, experience] = await Promise.all([
    getSettings(),
    getProjects(),
    getExperience(),
  ]);

  const role = settings.title ? `${settings.title} · Universidad de Concepción` : es.hero.role;
  const about = resolveAboutCopy(settings);

  const featured = projects
    .filter((project) => project.featured)
    .map((project) => ({
      id: String(project.id),
      href: `/proyectos/${project.slug || slugify(project.title)}`,
      meta: `${project.category} / ${project.year}`,
      title: project.title,
      summary: project.summary,
      outcome: project.outcome,
      tags: project.tags,
    }));

  return (
    <Portfolio
      settings={settings}
      dict={es}
      role={role}
      about={about}
      projects={featured}
      experience={experience.map((item) => ({
        id: item.id,
        period: item.period,
        role: item.role,
        company: item.company,
      }))}
    />
  );
}
