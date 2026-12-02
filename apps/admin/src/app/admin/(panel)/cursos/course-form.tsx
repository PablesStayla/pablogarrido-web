import { SubmitButton } from "@/components/admin/submit-button";
import { Checkbox, Field, TextArea } from "@/components/admin/ui";
import type { courses } from "@/db/schema";
import { saveCourse } from "@/lib/actions/courses";
import { dateToChileInput } from "@/lib/chile-time";

/**
 * Formulario de curso compartido por el listado (creación y edición inline)
 * y la página de detalle (edición). Módulo plano: no es una página de Next.
 */

type Course = typeof courses.$inferSelect;

function courseIdInput(course?: Course) {
  return course ? <input type="hidden" name="id" value={course.id} /> : null;
}

function courseTitleDefault(course?: Course) {
  return course?.title ?? "";
}

function courseSlugDefault(course?: Course) {
  return course?.slug ?? "";
}

function courseSummaryDefault(course?: Course) {
  return course?.summary ?? "";
}

function courseLandingDefault(course?: Course) {
  return course?.landingMd ?? "";
}

function coursePriceDefault(course?: Course) {
  return course?.priceClp ?? 0;
}

function courseOrderDefault(course?: Course) {
  return course?.sortOrder ?? 0;
}

function coursePublishedDefault(course?: Course) {
  return course?.status === "published";
}

function coursePublishAtDefault(course?: Course) {
  return dateToChileInput(course?.publishAt);
}

function courseSubmitLabel(course?: Course) {
  return course ? "Guardar cambios" : "Crear curso";
}

function CourseTextFields({ course }: { course?: Course }) {
  return (
    <>
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={courseTitleDefault(course)} required />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Slug"
          name="slug"
          defaultValue={courseSlugDefault(course)}
          required
          hint="Minúsculas con guiones: fundamentos-de-flotacion."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Resumen"
          name="summary"
          defaultValue={courseSummaryDefault(course)}
          rows={3}
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Ficha de venta (Markdown)"
          name="landingMd"
          defaultValue={courseLandingDefault(course)}
          rows={12}
        />
      </div>
    </>
  );
}

function CoursePublishFields({ course }: { course?: Course }) {
  return (
    <>
      <Field
        label="Precio (CLP)"
        name="priceClp"
        type="number"
        min="0"
        step="1"
        defaultValue={coursePriceDefault(course)}
      />
      <Field
        label="Orden"
        name="sortOrder"
        type="number"
        defaultValue={courseOrderDefault(course)}
      />
      <Checkbox
        label="Publicado"
        name="published"
        defaultChecked={coursePublishedDefault(course)}
      />
      <div className="sm:col-span-2">
        <Field
          label="Publicación programada"
          name="publishAt"
          type="datetime-local"
          defaultValue={coursePublishAtDefault(course)}
          hint="Opcional y en hora de Chile: si es futura, el curso no se muestra hasta esa fecha."
        />
      </div>
    </>
  );
}

export function CourseForm({ course }: { course?: Course }) {
  return (
    <form action={saveCourse} className="grid gap-4 sm:grid-cols-2">
      {courseIdInput(course)}
      <CourseTextFields course={course} />
      <CoursePublishFields course={course} />
      <div className="sm:col-span-2">
        <SubmitButton>{courseSubmitLabel(course)}</SubmitButton>
      </div>
    </form>
  );
}
