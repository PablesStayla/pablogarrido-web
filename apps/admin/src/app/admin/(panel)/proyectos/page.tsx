import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { ProjectItemCard } from "@/components/admin/project-item-card";
import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, FormField, PageHeader, TextArea } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import type { projects } from "@/db/schema";
import {
  deleteProject,
  duplicateProject,
  saveProject,
  toggleProjectFeatured,
  toggleProjectStatus,
} from "@/lib/actions/projects";
import { requireAdminPage } from "@/lib/admin-session";
import { dateToChileInput } from "@/lib/chile-time";
import { adminAllProjects } from "@/lib/data";
import { publishState } from "@/lib/publish";
import { slugify } from "@/lib/slug";

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

export const metadata: Metadata = {
  title: "Proyectos",
  robots: { index: false },
};

type Project = typeof projects.$inferSelect;
type StatusFilter = "draft" | "published" | "scheduled";

type ProjectFormValues = {
  id?: number;
  title: string;
  slug: string;
  developmentStatus: string;
  category: string;
  year: string;
  summary: string;
  problem: string;
  featuresText: string;
  demoUrl: string;
  repoUrl: string;
  outcome: string;
  tagsText: string;
  published: boolean;
  featured: boolean;
  publishAt: string;
  sortOrder: number;
  submitLabel: string;
};

const EMPTY_FORM_VALUES: ProjectFormValues = {
  title: "",
  slug: "",
  developmentStatus: "completado",
  category: "",
  year: "",
  summary: "",
  problem: "",
  featuresText: "",
  demoUrl: "",
  repoUrl: "",
  outcome: "",
  tagsText: "",
  published: true,
  featured: false,
  publishAt: "",
  sortOrder: 0,
  submitLabel: "Crear proyecto",
};

function formValuesFor(project?: Project): ProjectFormValues {
  if (!project) return EMPTY_FORM_VALUES;
  return {
    id: project.id,
    title: project.title,
    slug: project.slug,
    developmentStatus: project.developmentStatus || "completado",
    category: project.category,
    year: project.year,
    summary: project.summary,
    problem: project.problem,
    featuresText: project.features.join("\n"),
    demoUrl: project.demoUrl,
    repoUrl: project.repoUrl,
    outcome: project.outcome,
    tagsText: project.tags.join(", "),
    published: project.status === "published",
    featured: project.featured,
    publishAt: dateToChileInput(project.publishAt),
    sortOrder: project.sortOrder,
    submitLabel: "Guardar cambios",
  };
}

function ProjectIdentityFields({ values }: { values: ProjectFormValues }) {
  return (
    <>
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={values.title} required />
      </div>
      <Field
        label="Slug (URL)"
        name="slug"
        defaultValue={values.slug}
        placeholder="ej: mi-producto-tecnico"
        hint="Identificador en /proyectos/slug. Opcional: si se omite, se genera del título."
      />
      <FormField.Root>
        <FormField.Label htmlFor="project-developmentStatus">Estado de desarrollo</FormField.Label>
        <FormField.Select
          id="project-developmentStatus"
          name="developmentStatus"
          defaultValue={values.developmentStatus}
        >
          <option value="completado">Completado</option>
          <option value="mvp">MVP Funcional</option>
          <option value="en_desarrollo">En desarrollo</option>
          <option value="prototipo">Prototipo</option>
        </FormField.Select>
      </FormField.Root>
      <Field label="Categoría" name="category" defaultValue={values.category} />
      <Field label="Año" name="year" defaultValue={values.year} />
    </>
  );
}

function ProjectContentFields({ values }: { values: ProjectFormValues }) {
  return (
    <>
      <div className="sm:col-span-2">
        <TextArea label="Resumen" name="summary" defaultValue={values.summary} rows={3} />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Problema que resuelve"
          name="problem"
          defaultValue={values.problem}
          rows={2}
          placeholder="Describe la necesidad técnica o industrial que este producto o desarrollo aborda…"
          hint="Aparece en la ficha individual de producto."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Funcionalidades clave"
          name="features"
          defaultValue={values.featuresText}
          rows={3}
          placeholder="Una funcionalidad por línea…"
          hint="Lista de capacidades y características del MVP."
        />
      </div>
      <Field
        label="Demo desplegada (URL)"
        name="demoUrl"
        defaultValue={values.demoUrl}
        placeholder="https://… o vacío si usa el visor interno"
      />
      <Field
        label="Repositorio GitHub (URL)"
        name="repoUrl"
        defaultValue={values.repoUrl}
        placeholder="https://github.com/PablesStayla/…"
      />
      <div className="sm:col-span-2">
        <TextArea
          label="Resultado"
          name="outcome"
          defaultValue={values.outcome}
          rows={2}
          placeholder="8 simulaciones CFD 2D sobre un protocolo experimental reproducible…"
          hint="Evidencia breve que aparece bajo el resumen en la portada."
        />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Etiquetas"
          name="tags"
          defaultValue={values.tagsText}
          placeholder="Flotación, Recuperación Cu, Pruebas en planta"
          hint="Separadas por coma."
        />
      </div>
    </>
  );
}

function ProjectPublishingFields({ values }: { values: ProjectFormValues }) {
  return (
    <>
      <Checkbox label="Publicado en el sitio" name="published" defaultChecked={values.published} />
      <Checkbox label="Destacado en la portada" name="featured" defaultChecked={values.featured} />
      <div className="sm:col-span-2">
        <Field
          label="Publicación programada"
          name="publishAt"
          type="datetime-local"
          defaultValue={values.publishAt}
          hint="Opcional y en hora de Chile: si es futura, el proyecto no se muestra hasta esa fecha."
        />
      </div>
      <Field label="Orden" name="sortOrder" type="number" defaultValue={values.sortOrder} />
      <div className="sm:col-span-2">
        <SubmitButton>{values.submitLabel}</SubmitButton>
      </div>
    </>
  );
}

function ProjectForm({ project }: { project?: Project }) {
  const values = formValuesFor(project);
  return (
    <form action={saveProject} className="grid gap-4 sm:grid-cols-2">
      <ProjectIdentityFields values={values} />
      <ProjectContentFields values={values} />
      <ProjectPublishingFields values={values} />
    </form>
  );
}

function SortLinks({
  manualHref,
  recentHref,
  recent,
}: {
  manualHref: string;
  recentHref: string;
  recent: boolean;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted">
      <span className="tracking-wider uppercase">Orden</span>
      <Link
        href={manualHref}
        aria-current={recent ? undefined : "page"}
        className={recent ? "hover:text-accent" : "text-accent underline"}
      >
        manual
      </Link>
      <span aria-hidden="true">·</span>
      <Link
        href={recentHref}
        aria-current={recent ? "page" : undefined}
        className={recent ? "text-accent underline" : "hover:text-accent"}
      >
        actualizados primero
      </Link>
    </div>
  );
}

const STATUS_ACTION = {
  published: { label: "Pasar a borrador", icon: icons.eye, active: true },
  draft: { label: "Publicar", icon: icons.check, active: false },
} as const;

function ProjectRowActions({ project }: { project: Project }) {
  const isPublished = publishState(project.status, project.publishAt) === "published";
  const slug = project.slug || slugify(project.title);
  const statusUi = project.status === "published" ? STATUS_ACTION.published : STATUS_ACTION.draft;
  return (
    <ProjectItemCard.Actions>
      <ProjectItemCard.QuickAction
        projectId={project.id}
        label={statusUi.label}
        icon={statusUi.icon}
        action={toggleProjectStatus}
        active={statusUi.active}
      />
      <ProjectItemCard.QuickAction
        projectId={project.id}
        label={project.featured ? "Quitar destacado" : "Destacar"}
        icon={icons.star}
        action={toggleProjectFeatured}
        active={project.featured}
      />
      <ProjectItemCard.QuickAction
        projectId={project.id}
        label="Duplicar"
        icon={icons.copy}
        action={duplicateProject}
      />
      <ProjectItemCard.HistoryAction projectId={project.id} />
      {isPublished ? (
        <ProjectItemCard.CopyLinkAction url={`${PUBLIC_URL}/proyectos/${slug}`} />
      ) : null}
      <ProjectItemCard.DeleteAction
        projectId={project.id}
        title={project.title}
        action={deleteProject}
      />
    </ProjectItemCard.Actions>
  );
}

function ProjectCardRow({ project }: { project: Project }) {
  return (
    <ProjectItemCard.Root>
      <ProjectItemCard.Header>
        <ProjectItemCard.Heading title={project.title}>
          <ProjectItemCard.StatusBadge status={project.status} publishAt={project.publishAt} />
          <ProjectItemCard.Meta
            category={project.category}
            year={project.year}
            featured={project.featured}
          />
        </ProjectItemCard.Heading>
        <ProjectRowActions project={project} />
      </ProjectItemCard.Header>

      <ProjectItemCard.Content
        summary={project.summary}
        updatedAt={project.updatedAt}
        publishAt={project.publishAt}
      />

      <ProjectItemCard.Editor>
        <ProjectForm project={project} />
      </ProjectItemCard.Editor>
    </ProjectItemCard.Root>
  );
}

function ProjectList({ items, filtering }: { items: Project[]; filtering: boolean }) {
  if (items.length === 0) {
    return (
      <p className="border border-line bg-bg p-5 text-sm text-muted">
        {filtering
          ? "No hay proyectos que coincidan con los filtros."
          : "Aún no hay proyectos. Añade el primero arriba."}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {items.map((project) => (
        <ProjectCardRow key={project.id} project={project} />
      ))}
    </div>
  );
}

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
