import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { Field, PageHeader, TextArea } from "@/components/admin/ui";
import type { lessons } from "@/db/schema";
import { deleteLesson, saveLesson } from "@/lib/actions/courses";
import { adminCourseLessons, adminGetCourse } from "@/lib/data";
import { PUBLISH_LABELS, publishState } from "@/lib/publish";
import { CourseForm } from "../course-form";

export const metadata: Metadata = {
  title: "Lecciones",
  robots: { index: false },
};

type Lesson = typeof lessons.$inferSelect;

function lessonIdInput(lesson?: Lesson) {
  return lesson ? <input type="hidden" name="id" value={lesson.id} /> : null;
}

function lessonTitleDefault(lesson?: Lesson) {
  return lesson?.title ?? "";
}

function lessonSlugDefault(lesson?: Lesson) {
  return lesson?.slug ?? "";
}

function lessonContentDefault(lesson?: Lesson) {
  return lesson?.contentMd ?? "";
}

function lessonOrderDefault(lesson?: Lesson) {
  return lesson?.sortOrder ?? 0;
}

function lessonSubmitLabel(lesson?: Lesson) {
  return lesson ? "Guardar cambios" : "Crear lección";
}

function LessonForm({ courseId, lesson }: { courseId: number; lesson?: Lesson }) {
  return (
    <form action={saveLesson} className="grid gap-4 sm:grid-cols-2">
      {lessonIdInput(lesson)}
      <input type="hidden" name="courseId" value={courseId} />
      <div className="sm:col-span-2">
        <Field label="Título" name="title" defaultValue={lessonTitleDefault(lesson)} required />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="Slug"
          name="slug"
          defaultValue={lessonSlugDefault(lesson)}
          required
          hint="Minúsculas con guiones: introduccion-a-la-flotacion."
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Contenido (Markdown)"
          name="contentMd"
          defaultValue={lessonContentDefault(lesson)}
          rows={14}
        />
      </div>
      <Field
        label="Orden"
        name="sortOrder"
        type="number"
        defaultValue={lessonOrderDefault(lesson)}
      />
      <div className="sm:col-span-2">
        <SubmitButton>{lessonSubmitLabel(lesson)}</SubmitButton>
      </div>
    </form>
  );
}

function LessonCard({ courseId, lesson }: { courseId: number; lesson: Lesson }) {
  return (
    <article className="border border-line bg-bg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg leading-snug">{lesson.title}</h3>
          <p className="mt-1 text-xs tracking-wider text-muted uppercase">
            {lesson.slug} · orden {lesson.sortOrder}
          </p>
        </div>
        <form action={deleteLesson}>
          <input type="hidden" name="id" value={lesson.id} />
          <input type="hidden" name="courseId" value={courseId} />
          <ConfirmButton message={`¿Mover “${lesson.title}” a la papelera?`} />
        </form>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-medium tracking-wider text-muted uppercase select-none hover:text-accent">
          Editar
        </summary>
        <div className="mt-4 border-t border-line pt-4">
          <LessonForm courseId={courseId} lesson={lesson} />
        </div>
      </details>
    </article>
  );
}

function LessonList({ courseId, lessons: items }: { courseId: number; lessons: Lesson[] }) {
  return (
    <div className="space-y-4">
      {items.map((lesson) => (
        <LessonCard key={lesson.id} courseId={courseId} lesson={lesson} />
      ))}
      {items.length === 0 ? (
        <p className="border border-line bg-bg p-5 text-sm text-muted">
          Aún no hay lecciones. Añade la primera arriba.
        </p>
      ) : null}
    </div>
  );
}

type DetailCourse = NonNullable<Awaited<ReturnType<typeof adminGetCourse>>>;

function CourseDetailHeader({ course }: { course: DetailCourse }) {
  return (
    <>
      <Link
        href="/admin/cursos"
        className="text-xs font-medium tracking-wider text-muted uppercase hover:text-accent"
      >
        ← Cursos
      </Link>

      <div className="mt-4">
        <PageHeader
          title={course.title}
          description={`${course.slug} · ${PUBLISH_LABELS[publishState(course.status, course.publishAt)]}`}
        />
      </div>
    </>
  );
}

export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseId = Number(id);
  if (!Number.isInteger(courseId)) notFound();
  const course = await adminGetCourse(courseId);
  if (!course) notFound();
  const courseLessons = await adminCourseLessons(course.id);

  return (
    <>
      <CourseDetailHeader course={course} />

      <details className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          Editar curso
        </summary>
        <div className="border-t border-line p-5">
          <CourseForm course={course} />
        </div>
      </details>

      <h2 className="mb-4 font-serif text-xl tracking-tight">Lecciones</h2>

      <details className="mb-8 border border-line bg-bg">
        <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium select-none">
          + Añadir lección
        </summary>
        <div className="border-t border-line p-5">
          <LessonForm courseId={course.id} />
        </div>
      </details>

      <LessonList courseId={course.id} lessons={courseLessons} />
    </>
  );
}
