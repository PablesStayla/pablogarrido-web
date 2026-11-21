import type { Metadata } from "next";
import { ProjectsSearchList } from "@/components/projects-search-list";
import { formatChileDate } from "@/lib/chile-time";
import { getProjects, getProjectsLastUpdated } from "@/lib/data";
import { pageOpenGraph } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;

const description =
  "Portafolio de proyectos de ingeniería metalúrgica: optimización de procesos, analítica de datos, hidrometalurgia y gestión de proyectos.";

export const metadata: Metadata = {
  title: "Proyectos",
  alternates: { canonical: "/proyectos" },
  description,
  openGraph: pageOpenGraph("/proyectos", "Proyectos", description),
};

export default async function ProjectsPage() {
  const [projects, lastUpdated] = await Promise.all([getProjects(), getProjectsLastUpdated()]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-20 md:py-28">
      <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">Portafolio</p>
      <h1 className="mt-4 font-serif text-4xl tracking-tight md:text-6xl">
        Proyectos<span className="text-accent">.</span>
      </h1>
      <p className="mt-6 max-w-2xl leading-relaxed text-muted">
        Investigación experimental, modelamiento CFD y desarrollo de herramientas digitales. Cada
        proyecto presenta su contexto y alcance; los trabajos en curso se identifican como tales.
      </p>

      <ProjectsSearchList projects={projects} />

      <footer className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-6 text-xs text-muted">
        <p>
          Última actualización:{" "}
          {lastUpdated ? (
            <time dateTime={lastUpdated.toISOString()} className="font-medium text-ink">
              {formatChileDate(lastUpdated)}
            </time>
          ) : (
            <span>sin registro en la base de datos</span>
          )}
        </p>
      </footer>
    </div>
  );
}
