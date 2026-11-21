import Link from "next/link";
import type { PublicProject } from "@/lib/data";

type ProjectCardProps = {
  project: PublicProject;
  index: number;
};

const STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  completado: {
    label: "Completado",
    tone: "border-line text-muted",
  },
  mvp: {
    label: "MVP Funcional",
    tone: "border-accent/50 text-accent font-semibold",
  },
  en_desarrollo: {
    label: "En desarrollo",
    tone: "border-signal/50 text-signal font-semibold",
  },
  prototipo: {
    label: "Prototipo",
    tone: "border-line text-muted",
  },
};

export function ProjectCard({ project, index }: ProjectCardProps) {
  const statusMeta = STATUS_LABELS[project.developmentStatus] ?? STATUS_LABELS.completado;

  return (
    <article
      data-analytics-project={project.id}
      className="group flex h-full flex-col border border-line bg-surface/50 p-6 transition-all hover:border-accent hover:bg-surface md:p-8"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-serif text-sm text-muted">{String(index + 1).padStart(2, "0")}</p>
        <div className="flex items-center gap-2">
          <span
            className={`border px-2 py-0.5 text-[10px] tracking-wider uppercase ${statusMeta.tone}`}
          >
            {statusMeta.label}
          </span>
          <span className="text-xs tracking-[0.15em] text-muted uppercase">{project.year}</span>
        </div>
      </div>

      <p className="mt-5 text-xs font-medium tracking-[0.15em] text-accent uppercase">
        {project.category}
      </p>

      <h3 className="mt-2 font-serif text-xl font-semibold leading-snug text-balance">
        <Link
          href={`/proyectos/${project.slug}`}
          className="transition-colors group-hover:text-accent"
        >
          {project.title}
        </Link>
      </h3>

      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{project.summary}</p>

      {project.outcome ? (
        <p className="mt-4 border-l-2 border-accent pl-3 text-xs leading-relaxed text-ink">
          {project.outcome}
        </p>
      ) : null}

      <ul className="mt-6 flex flex-wrap gap-1.5">
        {project.tags.map((tag) => (
          <li key={tag} className="border border-line bg-bg px-2 py-0.5 text-[11px] text-muted">
            {tag}
          </li>
        ))}
      </ul>

      <div className="mt-6 flex items-center justify-between border-t border-line/60 pt-4 text-xs">
        <Link
          href={`/proyectos/${project.slug}`}
          className="font-medium text-accent transition-colors group-hover:underline"
        >
          Ver ficha técnica y demo <span aria-hidden="true">→</span>
        </Link>
        {project.featured ? (
          <span className="text-[10px] font-semibold tracking-wider text-accent uppercase">
            ★ Destacado
          </span>
        ) : null}
      </div>
    </article>
  );
}
