import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { PageHeader } from "@/components/admin/ui";
import { Icon, icons } from "@/components/icons";
import { deleteCourse } from "@/lib/actions/courses";
import { requireAdminPage } from "@/lib/admin-session";
import { formatChileDateTime } from "@/lib/chile-time";
import { adminAllCourses } from "@/lib/data";
import { PUBLISH_LABELS, publishState } from "@/lib/publish";
import { CourseForm } from "./course-form";

const PUBLIC_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://pablogarrido.vercel.app";

export const metadata: Metadata = {
  title: "Cursos",
  robots: { index: false },
};

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

function StatusBadge({ status, publishAt }: { status: string; publishAt: Date | null }) {
  const state = publishState(status, publishAt);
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

const VALID_STATUSES = new Set(["draft", "published", "scheduled"]);
type StatusFilter = "draft" | "published" | "scheduled";

function parseStatusFilter(raw?: string): StatusFilter | undefined {
  return raw && VALID_STATUSES.has(raw) ? (raw as StatusFilter) : undefined;
}

function buildListQuery(query: string, extra: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: query || undefined, ...extra })) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

type AdminCourse = Awaited<ReturnType<typeof adminAllCourses>>[number];

function CourseCard({ course }: { course: AdminCourse }) {
  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg leading-snug">{course.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-muted uppercase">
            <StatusBadge status={course.status} publishAt={course.publishAt} />
            <span>{course.slug}</span>
            <span>
              {clp.format(course.priceClp)} · orden {course.sortOrder}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/historial?entity=curso&id=${course.id}&back=/admin/cursos`}
            className="inline-flex min-h-9 items-center gap-1.5 border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Icon path={icons.history} className="size-3.5" />
            Historial
          </Link>
          {publishState(course.status, course.publishAt) === "published" ? (
            <CopyLinkButton url={`${PUBLIC_URL}/cursos/${course.slug}`} />
          ) : null}
          <form action={deleteCourse}>
            <input type="hidden" name="id" value={course.id} />
            <ConfirmButton message={`¿Mover “${course.title}” a la papelera?`} />
          </form>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted">{course.summary}</p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>Actualizado el {formatChileDateTime(course.updatedAt)}</span>
        {course.publishAt ? <span>· {formatChileDateTime(course.publishAt)}</span> : null}
      </p>

      <Link
        href={`/admin/cursos/${course.id}`}
        className="mt-3 inline-block text-xs font-medium tracking-wider text-accent uppercase hover:underline"
      >
        Lecciones →
      </Link>

      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
          Editar
        </summary>
        <div className="mt-4 border-t border-line pt-4">
          <CourseForm course={course} />
        </div>
      </details>
    </article>
  );
}

export default async function AdminCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; new?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const query = params.q ?? "";
  const status = parseStatusFilter(params.status);
  const items = await adminAllCourses({ query, status });
  const emptyMessage =
    query || status
      ? "No hay cursos que coincidan con los filtros."
      : "Aún no hay cursos. Añade el primero arriba.";

  return (
    <>
      <PageHeader
        title="Cursos"
        description="Catálogo de cursos en línea: ficha de venta, precio y lecciones."
      />
      <ListToolbar
        query={query}
        placeholder="Buscar por título, slug o resumen…"
        hidden={{ status }}
        clearHref={`/admin/cursos${buildListQuery(query, { q: undefined })}`}
        filters={[
          {
            label: "Todos",
            href: `/admin/cursos${buildListQuery(query, { status: undefined })}`,
            active: !status,
          },
          {
            label: "Publicados",
            href: `/admin/cursos${buildListQuery(query, { status: "published" })}`,
            active: status === "published",
          },
          {
            label: "Programados",
            href: `/admin/cursos${buildListQuery(query, { status: "scheduled" })}`,
            active: status === "scheduled",
          },
          {
            label: "Borradores",
            href: `/admin/cursos${buildListQuery(query, { status: "draft" })}`,
            active: status === "draft",
          },
        ]}
      />
      <details open={params.new === "1"} className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nuevo curso
        </summary>
        <div className="border-t border-line p-5">
          <CourseForm />
        </div>
      </details>

      <div className="space-y-4">
        {items.map((course) => (
          <CourseCard key={course.id} course={course} />
        ))}
        {items.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">{emptyMessage}</p>
        ) : null}
      </div>
    </>
  );
}
