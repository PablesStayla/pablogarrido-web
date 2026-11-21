import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, PageHeader, TextArea } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import type { projects } from "@/db/schema";
import { deleteProject, saveProject } from "@/lib/actions/content";
import { requireAdminPage } from "@/lib/admin-session";
import { dateToChileInput, formatChileDateTime } from "@/lib/chile-time";
import { adminAllProjects } from "@/lib/data";
import { PUBLISH_LABELS, publishState } from "@/lib/publish";
import { slugify } from "@/lib/slug";

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

export const metadata: Metadata = {
  title: "Proyectos",
  robots: { index: false },
};

type Project = typeof projects.$inferSelect;
type StatusFilter = "draft" | "published" | "scheduled";

function ProjectStatusBadge({ project }: { project: Project }) {
  const state = publishState(project.status, project.publishAt);
  const tone =
    state === "published"
      ? "border-accent/50 text-accent"
      : state === "scheduled"
        ? "border-signal/50 text-signal"
        : "border-line text-muted";
  return (
    <span className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${tone}`}>
      {PUBLISH_LABELS[state]}
    </span>
  );
}

function ProjectForm({ project }: { project?: Project }) {
  return (
    <form action={saveProject} className="grid gap-4 sm:grid-cols-2">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={project?.title} required />
      </div>
      <Field
        label="Slug (URL)"
        name="slug"
        defaultValue={project?.slug}
        placeholder="ej: mi-producto-tecnico"
        hint="Identificador en /proyectos/slug. Opcional: si se omite, se genera del título."
      />
      <div>
        <label
          htmlFor="project-developmentStatus"
          className="block text-xs font-medium tracking-wider uppercase text-muted"
        >
          Estado de desarrollo
        </label>
        <select
          id="project-developmentStatus"
          name="developmentStatus"
          defaultValue={project?.developmentStatus ?? "completado"}
          className="mt-1.5 w-full border border-line bg-surface px-3 py-2 text-sm text-ink transition-colors focus:border-accent focus:outline-hidden"
        >
          <option value="completado">Completado</option>
          <option value="mvp">MVP Funcional</option>
          <option value="en_desarrollo">En desarrollo</option>
          <option value="prototipo">Prototipo</option>
        </select>
      </div>
      <Field label="Categoría" name="category" defaultValue={project?.category} />
      <Field label="Año" name="year" defaultValue={project?.year} />
      <div className="sm:col-span-2">
        <TextArea label="Resumen" name="summary" defaultValue={project?.summary} rows={3} />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Problema que resuelve"
          name="problem"
          defaultValue={project?.problem}
          rows={2}
          placeholder="Describe la necesidad técnica o industrial que este producto o desarrollo aborda…"
          hint="Aparece en la ficha individual de producto."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Funcionalidades clave"
          name="features"
          defaultValue={project?.features ? project.features.join("\n") : ""}
          rows={3}
          placeholder="Una funcionalidad por línea…"
          hint="Lista de capacidades y características del MVP."
        />
      </div>
      <Field
        label="Demo desplegada (URL)"
        name="demoUrl"
        defaultValue={project?.demoUrl}
        placeholder="https://… o vacío si usa el visor interno"
      />
      <Field
        label="Repositorio GitHub (URL)"
        name="repoUrl"
        defaultValue={project?.repoUrl}
        placeholder="https://github.com/PablesStayla/…"
      />
      <div className="sm:col-span-2">
        <TextArea
          label="Resultado"
          name="outcome"
          defaultValue={project?.outcome}
          rows={2}
          placeholder="8 simulaciones CFD 2D sobre un protocolo experimental reproducible…"
          hint="Evidencia breve que aparece bajo el resumen en la portada."
        />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Etiquetas"
          name="tags"
          defaultValue={project?.tags.join(", ")}
          placeholder="Flotación, Recuperación Cu, Pruebas en planta"
          hint="Separadas por coma."
        />
      </div>
      <Checkbox
        label="Publicado en el sitio"
        name="published"
        defaultChecked={project ? project.status === "published" : true}
      />
      <Checkbox
        label="Destacado en la portada"
        name="featured"
        defaultChecked={project?.featured}
      />
      <div className="sm:col-span-2">
        <Field
          label="Publicación programada"
          name="publishAt"
          type="datetime-local"
          defaultValue={dateToChileInput(project?.publishAt)}
          hint="Opcional y en hora de Chile: si es futura, el proyecto no se muestra hasta esa fecha."
        />
      </div>
      <Field label="Orden" name="sortOrder" type="number" defaultValue={project?.sortOrder ?? 0} />
      <div className="sm:col-span-2">
        <SubmitButton>{project ? "Guardar cambios" : "Crear proyecto"}</SubmitButton>
      </div>
    </form>
  );
}

function ProjectItem({ project }: { project: Project }) {
  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg leading-snug">{project.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-accent uppercase">
            <ProjectStatusBadge project={project} />
            <span>
              {project.category} · {project.year}
              {project.featured ? " · ★ destacado" : ""}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/historial?entity=proyecto&id=${project.id}&back=/admin/proyectos`}
            className="inline-flex min-h-9 items-center gap-1.5 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Icon path={icons.history} className="size-3.5" />
            Historial
          </Link>
          {publishState(project.status, project.publishAt) === "published" ? (
            <CopyLinkButton url={`${PUBLIC_URL}/proyectos#${slugify(project.title)}`} />
          ) : null}
          <form action={deleteProject}>
            <input type="hidden" name="id" value={project.id} />
            <ConfirmButton message={`¿Mover “${project.title}” a la papelera?`} />
          </form>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted">{project.summary}</p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>Actualizado el {formatChileDateTime(project.updatedAt)}</span>
        {project.publishAt ? <span>· {formatChileDateTime(project.publishAt)}</span> : null}
      </p>

      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
          Editar
        </summary>
        <div className="mt-4 border-t border-line pt-4">
          <ProjectForm project={project} />
        </div>
      </details>
    </article>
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

function ProjectList({ items, filtering }: { items: Project[]; filtering: boolean }) {
  return (
    <div className="space-y-4">
      {items.map((project) => (
        <ProjectItem key={project.id} project={project} />
      ))}
      {items.length === 0 ? (
        <p className="border border-line bg-bg p-5 text-sm text-muted">
          {filtering
            ? "No hay proyectos que coincidan con los filtros."
            : "Aún no hay proyectos. Añade el primero arriba."}
        </p>
      ) : null}
    </div>
  );
}

function parseStatusFilter(value: string | undefined): StatusFilter | undefined {
  return value === "draft" || value === "published" || value === "scheduled" ? value : undefined;
}

function buildSearch(
  state: { query: string; recent: boolean; status?: StatusFilter },
  extra: Record<string, string | undefined>,
): string {
  const search = new URLSearchParams();
  const values: Record<string, string | undefined> = {
    q: state.query || undefined,
    sort: state.recent ? "recent" : undefined,
    status: state.status,
    ...extra,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; status?: string; new?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const query = params.q ?? "";
  const recent = params.sort === "recent";
  const status = parseStatusFilter(params.status);
  const items = await adminAllProjects({ query, sort: recent ? "recent" : "manual", status });
  const filtering = Boolean(query || status);
  const qs = (extra: Record<string, string | undefined>) =>
    buildSearch({ query, recent, status }, extra);

  return (
    <>
      <PageHeader
        title="Proyectos"
        description="El portafolio que se muestra en la portada y en /proyectos."
      >
        {filtering ? (
          <p className="text-xs text-muted">
            {items.length} resultado{items.length === 1 ? "" : "s"}
            {query ? ` para “${query}”` : ""}
          </p>
        ) : null}
      </PageHeader>

      <ListToolbar
        query={query}
        placeholder="Buscar por título, categoría o etiqueta…"
        hidden={{ sort: recent ? "recent" : undefined, status }}
        clearHref={`/admin/proyectos${qs({ q: undefined })}`}
        filters={[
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
        ]}
      />

      <SortLinks
        manualHref={`/admin/proyectos${qs({ sort: undefined })}`}
        recentHref={`/admin/proyectos${qs({ sort: "recent" })}`}
        recent={recent}
      />

      <details open={params.new === "1"} className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nuevo proyecto
        </summary>
        <div className="border-t border-line p-5">
          <ProjectForm />
        </div>
      </details>

      <ProjectList items={items} filtering={filtering} />
    </>
  );
}
