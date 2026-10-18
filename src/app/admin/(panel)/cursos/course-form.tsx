import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, TextArea } from "@/components/admin/ui";
import type { courses } from "@/db/schema";
import { saveCourse } from "@/lib/actions/courses";

/**
 * Formulario de curso compartido por el listado (creación y edición inline)
 * y la página de detalle (edición). Módulo plano: no es una página de Next.
 */

type Course = typeof courses.$inferSelect;

export function CourseForm({ course }: { course?: Course }) {
  return (
    <form action={saveCourse} className="grid gap-4 sm:grid-cols-2">
      {course ? <input type="hidden" name="id" value={course.id} /> : null}
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={course?.title} required />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Slug"
          name="slug"
          defaultValue={course?.slug}
          required
          hint="Minúsculas con guiones: fundamentos-de-flotacion."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea label="Resumen" name="summary" defaultValue={course?.summary} rows={3} />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Ficha de venta (Markdown)"
          name="landingMd"
          defaultValue={course?.landingMd}
          rows={12}
        />
      </div>
      <Field
        label="Precio (CLP)"
        name="priceClp"
        type="number"
        min="0"
        step="1"
        defaultValue={course?.priceClp ?? 0}
      />
      <Field label="Orden" name="sortOrder" type="number" defaultValue={course?.sortOrder ?? 0} />
      <Checkbox
        label="Publicado"
        name="published"
        defaultChecked={course?.status === "published"}
      />
      <div className="sm:col-span-2">
        <SubmitButton>{course ? "Guardar cambios" : "Crear curso"}</SubmitButton>
      </div>
    </form>
  );
}
