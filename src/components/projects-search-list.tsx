"use client";

import { useMemo, useRef, useState } from "react";
import { Icon, icons } from "@/components/icons";
import { ProjectCard } from "@/components/project-card";
import { Reveal } from "@/components/reveal";
import type { PublicProject } from "@/lib/data";
import {
  filterProjects,
  PROJECT_CATEGORIES,
  type ProjectCategoryId,
  projectResultsKey,
  topProjectTags,
} from "@/lib/projects-filter";
import { slugify } from "@/lib/slug";

type ProjectsSearchListProps = {
  projects: PublicProject[];
};

export function ProjectsSearchList({ projects }: ProjectsSearchListProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProjectCategoryId>("all");
  const [transitionCycle, setTransitionCycle] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(
    () => filterProjects(projects, query, category),
    [projects, query, category],
  );
  const suggestedTags = useMemo(() => topProjectTags(projects, 4), [projects]);
  const currentKey = useMemo(() => projectResultsKey(filtered), [filtered]);
  const hasQuery = query.trim().length > 0;
  const hasFilters = hasQuery || category !== "all";

  function applyFilter(nextQuery: string, nextCategory: ProjectCategoryId) {
    const nextKey = projectResultsKey(filterProjects(projects, nextQuery, nextCategory));
    setQuery(nextQuery);
    setCategory(nextCategory);
    if (nextKey !== currentKey) {
      setTransitionCycle((cycle) => cycle + 1);
    }
  }

  function clearSearch() {
    applyFilter("", "all");
    inputRef.current?.focus();
  }

  const animateResults = transitionCycle > 0;

  return (
    <div className="mt-12 border-t border-line pt-10">
      <fieldset className="m-0 mb-4 flex flex-wrap items-center gap-2 border-0 p-0">
        <legend className="sr-only">Filtrar proyectos por categoría</legend>
        {PROJECT_CATEGORIES.map((item) => {
          const active = item.id === category;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => applyFilter(query, item.id)}
              className={`min-h-10 border px-3.5 py-2 text-xs font-medium tracking-[0.1em] uppercase transition-colors ${
                active
                  ? "border-ink bg-ink text-bg"
                  : "border-line bg-surface/40 text-muted hover:border-accent hover:text-accent"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </fieldset>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <search
          aria-label="Buscar proyectos por título o etiquetas"
          className="flex min-h-11 w-full max-w-xl items-center gap-3 border border-line bg-surface/50 px-3.5 transition-colors focus-within:border-accent has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent"
        >
          <Icon path={icons.search} className="size-4 shrink-0 text-muted" />
          <label htmlFor="proyectos-busqueda" className="sr-only">
            Buscar proyectos por título o etiquetas
          </label>
          <input
            ref={inputRef}
            id="proyectos-busqueda"
            type="search"
            value={query}
            onChange={(event) => applyFilter(event.target.value, category)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                applyFilter("", category);
              }
            }}
            placeholder="Buscar por título o etiqueta…"
            className="search-input-bare min-h-11 w-full bg-transparent text-sm text-ink placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                applyFilter("", category);
                inputRef.current?.focus();
              }}
              aria-label="Limpiar búsqueda"
              className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center text-muted transition-colors hover:text-accent"
            >
              <Icon path={icons.x} className="size-4" />
            </button>
          ) : null}
        </search>

        <p
          aria-live="polite"
          className="text-xs tracking-[0.12em] text-muted uppercase tabular-nums whitespace-nowrap shrink-0"
        >
          {hasFilters
            ? `Mostrando ${filtered.length} de ${projects.length}`
            : `${projects.length} ${projects.length === 1 ? "proyecto" : "proyectos"}`}
        </p>
      </div>

      {filtered.length === 0 ? (
        <ProjectsEmptyState
          query={query}
          hasFilters={hasFilters}
          hasQuery={hasQuery}
          suggestedTags={suggestedTags}
          animateResults={animateResults}
          transitionCycle={transitionCycle}
          onSelectTag={(tag) => applyFilter(tag, "all")}
          onClear={clearSearch}
        />
      ) : (
        <div className="projects-grid mt-10 grid gap-6 md:grid-cols-2">
          {filtered.map((project, index) => (
            <Reveal key={`${project.id}-${transitionCycle}`} delay={(index % 2) * 100}>
              <div
                id={slugify(project.title)}
                className={`scroll-mt-24 h-full ${animateResults ? "project-result-enter" : ""}`}
              >
                <ProjectCard project={project} index={index} />
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}

type EmptyStateProps = {
  query: string;
  hasFilters: boolean;
  hasQuery: boolean;
  suggestedTags: string[];
  animateResults: boolean;
  transitionCycle: number;
  onSelectTag: (tag: string) => void;
  onClear: () => void;
};

function ProjectsEmptyState({
  query,
  hasFilters,
  hasQuery,
  suggestedTags,
  animateResults,
  transitionCycle,
  onSelectTag,
  onClear,
}: EmptyStateProps) {
  const headline = hasQuery
    ? `No se encontraron resultados para “${query.trim()}”.`
    : hasFilters
      ? "No se encontraron resultados en esta categoría."
      : "No hay proyectos publicados todavía.";

  return (
    <div
      key={`empty-${transitionCycle}`}
      role="status"
      aria-live="polite"
      className={`mt-10 flex flex-col items-center border border-dashed border-line bg-surface/40 px-6 py-12 text-center md:px-10 md:py-14 ${
        animateResults ? "project-result-enter" : ""
      }`}
    >
      <div className="flex size-12 items-center justify-center border border-line bg-bg text-accent">
        <Icon path={icons.search} className="size-5" />
      </div>
      <p className="mt-5 text-[11px] font-medium tracking-[0.18em] text-accent uppercase">
        Sin resultados
      </p>
      <p className="mt-2 max-w-md font-serif text-2xl leading-snug text-ink">{headline}</p>
      <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-muted">
        {hasFilters
          ? "Prueba con otra palabra clave del título o selecciona una de las etiquetas disponibles:"
          : "Cuando se publiquen proyectos en el portafolio aparecerán listados en esta sección."}
      </p>
      {hasFilters && suggestedTags.length > 0 ? (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {suggestedTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectTag(tag)}
              className="border border-line bg-bg px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}
      {hasFilters ? (
        <button
          type="button"
          onClick={onClear}
          className="mt-7 inline-flex min-h-11 items-center gap-2 border border-ink bg-ink px-5 py-2.5 text-xs font-medium tracking-[0.12em] text-bg uppercase transition-opacity hover:opacity-85"
        >
          <Icon path={icons.x} className="size-3.5" />
          <span>Ver todos los proyectos</span>
        </button>
      ) : null}
    </div>
  );
}
