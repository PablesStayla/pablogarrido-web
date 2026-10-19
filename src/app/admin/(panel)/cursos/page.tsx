import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { errorText, Flash, PageHeader } from "@/components/admin/ui";
import { deleteCourse } from "@/lib/actions/courses";
import { adminAllCourses } from "@/lib/data";
import { CourseForm } from "./course-form";

export const metadata: Metadata = {
  title: "Cursos",
  robots: { index: false },
};

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

function StatusBadge({ status }: { status: string }) {
  const published = status === "published";
  return (
    <span
      className={`border px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${
        published ? "border-accent/50 text-accent" : "border-line text-muted"
      }`}
    >
      {published ? "Publicado" : "Borrador"}
    </span>
  );
}

export default async function AdminCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const params = await searchParams;
  const items = await adminAllCourses();

  return (
    <>
      <PageHeader
        title="Cursos"
        description="Catálogo de cursos en línea: ficha de venta, precio y lecciones."
      >
        <a
          href="/api/admin/export/cursos"
          className="border px-3 py-1.5 border-line text-xs text-muted hover:border-accent hover:text-accent"
        >
          Exportar CSV
        </a>
      </PageHeader>
      <Flash
        saved={"saved" in params}
        deleted={"deleted" in params}
        error={errorText(params.error)}
      />

      <details className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir nuevo curso
        </summary>
        <div className="border-t border-line p-5">
          <CourseForm />
        </div>
      </details>

      <div className="space-y-4">
        {items.map((course) => (
          <article key={course.id} className="border border-line bg-bg p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg leading-snug">{course.title}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs tracking-wider text-muted uppercase">
                  <StatusBadge status={course.status} />
                  <span>{course.slug}</span>
                  <span>
                    {clp.format(course.priceClp)} · orden {course.sortOrder}
                  </span>
                </p>
              </div>
              <form action={deleteCourse}>
                <input type="hidden" name="id" value={course.id} />
                <ConfirmButton message={`¿Eliminar “${course.title}”?`} />
              </form>
            </div>

            <p className="mt-3 text-sm text-muted">{course.summary}</p>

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
        ))}
        {items.length === 0 ? (
          <p className="border border-line bg-bg p-5 text-sm text-muted">
            Aún no hay cursos. Añade el primero arriba.
          </p>
        ) : null}
      </div>
    </>
  );
}
