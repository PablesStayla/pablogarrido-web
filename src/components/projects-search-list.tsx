"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ProjectCard } from "@/components/project-card";
import { Reveal } from "@/components/reveal";
import type { PublicProject } from "@/lib/data";

type FilterTab = "todos" | "mvp" | "simuladores" | "investigacion";

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "todos", label: "Todos los desarrollos" },
  { id: "mvp", label: "Productos y MVPs" },
  { id: "simuladores", label: "Simuladores de Procesos" },
  { id: "investigacion", label: "Investigación y CFD" },
];

function matchesTab(project: PublicProject, tab: FilterTab): boolean {
  if (tab === "mvp") return project.developmentStatus === "mvp";
  if (tab === "simuladores") {
    return (
      project.slug.includes("simulacion") ||
      project.slug.includes("analitica") ||
      project.category.toLowerCase().includes("analítica") ||
      project.category.toLowerCase().includes("modelamiento")
    );
  }
  if (tab === "investigacion") {
    const cat = project.category.toLowerCase();
    return (
      cat.includes("tesis") ||
      cat.includes("codelco") ||
      cat.includes("fondecyt") ||
      project.tags.some((t) => t.toLowerCase().includes("cfd"))
    );
  }
  return true;
}

function matchesQuery(project: PublicProject, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    project.title.toLowerCase().includes(q) ||
    project.summary.toLowerCase().includes(q) ||
    project.category.toLowerCase().includes(q) ||
    project.tags.some((t) => t.toLowerCase().includes(q))
  );
}

export function ProjectsSearchList({ projects }: { projects: PublicProject[] }) {
  const [activeTab, setActiveTab] = useState<FilterTab>("todos");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim();
    return projects.filter((project) => matchesTab(project, activeTab) && matchesQuery(project, q));
  }, [projects, activeTab, deferredSearch]);

  return (
    <div className="mt-12 space-y-8">
      {/* ── Controles de filtrado ─────────────────────────── */}
      <div className="flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? "border-accent bg-accent text-bg"
                  : "border-line bg-surface text-muted hover:border-accent hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full max-w-xs">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por tecnología o palabra..."
            aria-label="Buscar en proyectos"
            className="w-full border border-line bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-hidden"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-ink"
              aria-label="Limpiar búsqueda"
            >
              ✕
            </button>
          ) : null}
        </div>
      </div>

      {/* ── Lista de proyectos ────────────────────────────── */}
      {filtered.length === 0 ? (
        <div className="border border-line bg-surface p-12 text-center">
          <p className="text-sm text-muted">
            No se encontraron proyectos para el criterio seleccionado.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("todos");
              setSearch("");
            }}
            className="mt-4 text-xs font-semibold text-accent hover:underline"
          >
            Restablecer todos los filtros
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filtered.map((project, index) => (
            <Reveal key={project.id} delay={(index % 2) * 100}>
              <div id={project.slug} className="h-full scroll-mt-24">
                <ProjectCard project={project} index={index} />
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
