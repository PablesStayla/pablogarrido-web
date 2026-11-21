import type { Metadata } from "next";
import { ProjectsSearchList } from "@/components/projects-search-list";
import { getProjects } from "@/lib/data";
import { pageOpenGraph } from "@/lib/site";

// Cambios del CMS se reflejan entre despliegues sin depender de la caché ISR
// de una aplicación distinta. Optimizar con invalidación firmada en una etapa posterior.
export const revalidate = 0;

const description =
  "Catálogo de productos de software, simuladores interactivos e investigación en ingeniería metalúrgica y fluidodinámica (CFD).";

export const metadata: Metadata = {
  title: "Proyectos / MVPs",
  alternates: { canonical: "/proyectos" },
  description,
  openGraph: pageOpenGraph("/proyectos", "Proyectos / MVPs", description),
};

export default async function ProjectsPage() {
  const projects = await getProjects();

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 md:py-24">
      <header className="border-b border-line pb-10">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Catálogo Técnico & Productos
        </p>
        <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-ink md:text-5xl">
          Proyectos / MVPs<span className="text-accent">.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted md:text-lg">
          Soluciones de software, herramientas interactivas de ingeniería y modelación numérica.
          Cada desarrollo cuenta con ficha técnica, arquitectura, estado de avance y demostración en
          vivo.
        </p>
      </header>

      <ProjectsSearchList projects={projects} />
    </div>
  );
}
