import Link from "next/link";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { Icon, icons } from "@/components/icons";
import { formatChileDateTime } from "@/lib/chile-time";
import { PUBLISH_LABELS, type PublishState, publishState } from "@/lib/publish";

const STATUS_TONES: Record<PublishState, string> = {
  published: "border-accent/50 text-accent",
  scheduled: "border-signal/50 text-signal",
  draft: "border-line text-muted",
};

function ProjectItemRoot({ children }: { children: ReactNode }) {
  return <article className="border border-line bg-bg p-5">{children}</article>;
}

function ProjectItemHeader({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-3">{children}</div>;
}

function ProjectItemHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <h2 className="font-serif text-lg leading-snug">{title}</h2>
      {children ? (
        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-accent uppercase">
          {children}
        </p>
      ) : null}
    </div>
  );
}

function ProjectItemStatusBadge({
  status,
  publishAt,
}: {
  status: string;
  publishAt: Date | null | undefined;
}) {
  const state = publishState(status, publishAt);
  return (
    <span
      className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${STATUS_TONES[state]}`}
    >
      {PUBLISH_LABELS[state]}
    </span>
  );
}

function ProjectItemMeta({
  category,
  year,
  featured,
}: {
  category: string;
  year: string;
  featured: boolean;
}) {
  return (
    <span>
      {category} · {year}
      {featured ? " · ★ destacado" : ""}
    </span>
  );
}

function ProjectItemActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function ProjectItemHistoryAction({ projectId }: { projectId: number }) {
  return (
    <Link
      href={`/admin/historial?entity=proyecto&id=${projectId}&back=/admin/proyectos`}
      className="inline-flex min-h-9 items-center gap-1.5 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
    >
      <Icon path={icons.history} className="size-3.5" />
      Historial
    </Link>
  );
}

function ProjectItemCopyLinkAction({ url }: { url: string }) {
  return <CopyLinkButton url={url} />;
}

function ProjectItemDeleteAction({
  projectId,
  title,
  action,
}: {
  projectId: number;
  title: string;
  action: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={projectId} />
      <ConfirmButton message={`¿Mover “${title}” a la papelera?`} />
    </form>
  );
}

function ProjectItemContent({
  summary,
  updatedAt,
  publishAt,
  children,
}: {
  summary: string;
  updatedAt: Date;
  publishAt?: Date | null;
  children?: ReactNode;
}) {
  return (
    <>
      <p className="mt-3 text-sm text-muted">{summary}</p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>Actualizado el {formatChileDateTime(updatedAt)}</span>
        {publishAt ? <span>· {formatChileDateTime(publishAt)}</span> : null}
      </p>
      {children}
    </>
  );
}

function ProjectItemQuickAction({
  projectId,
  label,
  icon,
  action,
  active = false,
}: {
  projectId: number;
  label: string;
  icon: string;
  action: (formData: FormData) => void | Promise<void>;
  active?: boolean;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={projectId} />
      <button
        type="submit"
        className={`inline-flex min-h-9 items-center gap-1.5 border px-3 text-xs transition-colors ${
          active
            ? "border-accent/50 text-accent hover:border-accent"
            : "border-line text-muted hover:border-accent hover:text-accent"
        }`}
      >
        <Icon path={icon} className="size-3.5" />
        {label}
      </button>
    </form>
  );
}

function ProjectItemEditor({
  label = "Editar",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
        {label}
      </summary>
      <div className="mt-4 border-t border-line pt-4">{children}</div>
    </details>
  );
}

/** Compound components para tarjetas de proyectos en el panel administrativo. */
export const ProjectItemCard = {
  Root: ProjectItemRoot,
  Header: ProjectItemHeader,
  Heading: ProjectItemHeading,
  StatusBadge: ProjectItemStatusBadge,
  Meta: ProjectItemMeta,
  Actions: ProjectItemActions,
  QuickAction: ProjectItemQuickAction,
  HistoryAction: ProjectItemHistoryAction,
  CopyLinkAction: ProjectItemCopyLinkAction,
  DeleteAction: ProjectItemDeleteAction,
  Content: ProjectItemContent,
  Editor: ProjectItemEditor,
};
