import type { Metadata } from "next";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { ProjectForm } from "@/components/admin/projects/project-form";
import { ProjectList, SortLinks } from "@/components/admin/projects/project-list";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { requireAdminPage } from "@/lib/admin-session";
import { adminAllProjects } from "@/lib/data";

export const metadata: Metadata = {
  title: "Proyectos",
  robots: { index: false },
};
type StatusFilter = "draft" | "published" | "scheduled";

function parseStatusFilter(value: string | undefined): StatusFilter | undefined {
  return value === "draft" || value === "published" || value === "scheduled" ? value : undefined;
}

function appendDefined(search: URLSearchParams, entries: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(entries)) {
    if (value) search.set(key, value);
  }
}

function buildSearch(
  state: { query: string; recent: boolean; status?: StatusFilter },
  extra: Record<string, string | undefined>,
): string {
  const search = new URLSearchParams();
  appendDefined(search, {
    q: state.query || undefined,
    sort: state.recent ? "recent" : undefined,
    status: state.status,
  });
  appendDefined(search, extra);
  const text = search.toString();
  return text ? `?${text}` : "";
}

function formatFilterSummary(count: number, query: string): string {
  const plural = count === 1 ? "" : "s";
  const suffix = query ? ` para “${query}”` : "";
  return `${count} resultado${plural}${suffix}`;
}

function buildStatusFilters(
  status: StatusFilter | undefined,
  qs: (extra: Record<string, string | undefined>) => string,
) {
  return [
    { label: "Todos", href: `/admin/proyectos${qs({ status: undefined })}`, active: !status },
    {
      label: "Publicados",
      href: `/admin/proyectos${qs({ status: "published" })}`,
      active: status === "published",
    },
    {
      label: "Programados",
      href: `/admin/proyectos${qs({ status: "scheduled" })}`,
      active: status === "scheduled",
    },
    {
      label: "Borradores",
      href: `/admin/proyectos${qs({ status: "draft" })}`,
      active: status === "draft",
    },
  ];
}

function parseProjectsParams(params: { q?: string; sort?: string; status?: string; new?: string }) {
  const query = params.q ?? "";
  const recent = params.sort === "recent";
  const status = parseStatusFilter(params.status);
  return {
    query,
    recent,
    sort: (recent ? "recent" : "manual") as "recent" | "manual",
    status,
    filtering: Boolean(query || status),
    openNew: params.new === "1",
  };
}

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; status?: string; new?: string }>;
}) {
  await requireAdminPage();
  const state = parseProjectsParams(await searchParams);
  const items = await adminAllProjects({
    query: state.query,
    sort: state.sort,
    status: state.status,
  });
  const qs = (extra: Record<string, string | undefined>) => buildSearch(state, extra);

  return (
    <>
      <PageHeader
        title="Proyectos"
        description="El portafolio que se muestra en la portada y en /proyectos."
      >
        <div className="flex flex-wrap items-center gap-3">
          {state.filtering ? (
            <p className="text-xs text-muted">{formatFilterSummary(items.length, state.query)}</p>
          ) : null}
          <a
            href="/admin/exportar/csv?entity=projects"
            className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-bg px-3.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Icon path={icons.download} className="size-3.5" />
            Exportar CSV
          </a>
        </div>
      </PageHeader>

      <ListToolbar
        query={state.query}
        placeholder="Buscar por título, categoría o etiqueta…"
        hidden={{ sort: state.recent ? "recent" : undefined, status: state.status }}
        clearHref={`/admin/proyectos${qs({ q: undefined })}`}
        filters={buildStatusFilters(state.status, qs)}
      />

      <SortLinks
        manualHref={`/admin/proyectos${qs({ sort: undefined })}`}
        recentHref={`/admin/proyectos${qs({ sort: "recent" })}`}
        recent={state.recent}
      />

      <details open={state.openNew} className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nuevo proyecto
        </summary>
        <div className="border-t border-line p-5">
          <ProjectForm />
        </div>
      </details>

      <ProjectList items={items} filtering={state.filtering} />
    </>
  );
}
