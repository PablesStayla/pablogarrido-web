import Link from "next/link";
import { ProjectItemCard } from "@/components/admin/project-item-card";
import { type Project, ProjectForm } from "@/components/admin/projects/project-form";
import { icons } from "@/components/icons";
import {
  deleteProject,
  duplicateProject,
  toggleProjectFeatured,
  toggleProjectStatus,
} from "@/lib/actions/projects";
import { publishState } from "@/lib/publish";
import { slugify } from "@/lib/slug";

/** Lista de proyectos del panel: orden, tarjetas y acciones por fila. */

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

export function SortLinks({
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

export function ProjectList({ items, filtering }: { items: Project[]; filtering: boolean }) {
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
