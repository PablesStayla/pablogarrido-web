"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { chileLocalToDate } from "@/lib/chile-time";
import { bool, idOrThrow, num, str } from "@/lib/form-helpers";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import { courseSchema, lessonSchema, templateSchema } from "@/lib/validation";

/**
 * Acciones de servidor del panel para cursos, lecciones y plantillas.
 * Todas exigen sesión válida y dejan registro en la auditoría.
 */

// ── Cursos ──────────────────────────────────────────────────────────────────

export async function saveCourse(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    slug: str(formData, "slug"),
    title: str(formData, "title"),
    summary: str(formData, "summary"),
    landingMd: str(formData, "landingMd"),
    priceClp: num(formData, "priceClp"),
    status: bool(formData, "published") ? "published" : "draft",
    publishAt: chileLocalToDate(str(formData, "publishAt")),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = courseSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/cursos?error=invalid");
  }
  const values = { ...parsed.data, updatedAt: new Date() };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.courses).where(eq(t.courses.id, id)).limit(1))[0];
    await db.update(t.courses).set(values).where(eq(t.courses.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "curso",
      detail: values.title,
      event: "content.update_course",
      before,
      after: values,
    });
  } else {
    await db.insert(t.courses).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "curso",
      detail: values.title,
      event: "content.create_course",
      after: values,
    });
  }

  revalidatePath("/admin/cursos");
  await updateTagsWithWebhook("courses");
  redirect("/admin/cursos?saved=1");
}

export async function deleteCourse(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/cursos");
  const db = await getDb();
  const before = (await db.select().from(t.courses).where(eq(t.courses.id, id)).limit(1))[0];
  // Sin claves foráneas: las lecciones se traspasan a la papelera con la misma
  // marca de tiempo que el curso, para restaurarlas juntas y no revivir las
  // que ya estaban eliminadas por separado.
  const at = new Date();
  await db
    .update(t.lessons)
    .set({ deletedAt: at })
    .where(and(eq(t.lessons.courseId, id), isNull(t.lessons.deletedAt)));
  await db.update(t.courses).set({ deletedAt: at }).where(eq(t.courses.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "curso",
    detail: `#${id}`,
    event: "content.delete_course",
    before,
  });

  revalidatePath("/admin/cursos");
  await updateTagsWithWebhook("courses");
  redirect("/admin/cursos?trashed=1");
}

// ── Lecciones ───────────────────────────────────────────────────────────────

export async function saveLesson(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const courseId = num(formData, "courseId");
  if (!courseId) {
    redirect("/admin/cursos?error=invalid");
  }
  const raw = {
    slug: str(formData, "slug"),
    title: str(formData, "title"),
    contentMd: str(formData, "contentMd"),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) {
    redirect(`/admin/cursos/${courseId}?error=invalid`);
  }
  const values = { ...parsed.data, courseId, updatedAt: new Date() };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.lessons).where(eq(t.lessons.id, id)).limit(1))[0];
    await db.update(t.lessons).set(values).where(eq(t.lessons.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "lección",
      detail: values.title,
      event: "content.update_lesson",
      before,
      after: values,
    });
  } else {
    await db.insert(t.lessons).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "lección",
      detail: values.title,
      event: "content.create_lesson",
      after: values,
    });
  }

  revalidatePath("/admin/cursos");
  revalidatePath(`/admin/cursos/${courseId}`);
  await updateTagsWithWebhook("courses");
  redirect(`/admin/cursos/${courseId}?saved=1`);
}

export async function deleteLesson(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/cursos");
  const courseId = num(formData, "courseId");
  if (!courseId) {
    redirect("/admin/cursos?error=invalid");
  }
  const db = await getDb();
  const before = (await db.select().from(t.lessons).where(eq(t.lessons.id, id)).limit(1))[0];
  await db.update(t.lessons).set({ deletedAt: new Date() }).where(eq(t.lessons.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "lección",
    detail: `#${id}`,
    event: "content.delete_lesson",
    before,
  });

  revalidatePath("/admin/cursos");
  revalidatePath(`/admin/cursos/${courseId}`);
  await updateTagsWithWebhook("courses");
  redirect(`/admin/cursos/${courseId}?trashed=1`);
}

// ── Plantillas ──────────────────────────────────────────────────────────────

export async function saveTemplate(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    slug: str(formData, "slug"),
    title: str(formData, "title"),
    descriptionMd: str(formData, "descriptionMd"),
    priceClp: num(formData, "priceClp"),
    fileName: str(formData, "fileName"),
    status: bool(formData, "published") ? "published" : "draft",
    publishAt: chileLocalToDate(str(formData, "publishAt")),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = templateSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/plantillas?error=invalid");
  }
  const values = { ...parsed.data, updatedAt: new Date() };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.templates).where(eq(t.templates.id, id)).limit(1))[0];
    await db.update(t.templates).set(values).where(eq(t.templates.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "plantilla",
      detail: values.title,
      event: "content.update_template",
      before,
      after: values,
    });
  } else {
    await db.insert(t.templates).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "plantilla",
      detail: values.title,
      event: "content.create_template",
      after: values,
    });
  }

  revalidatePath("/admin/plantillas");
  redirect("/admin/plantillas?saved=1");
}

export async function deleteTemplate(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/plantillas");
  const db = await getDb();
  const before = (await db.select().from(t.templates).where(eq(t.templates.id, id)).limit(1))[0];
  await db.update(t.templates).set({ deletedAt: new Date() }).where(eq(t.templates.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "plantilla",
    detail: `#${id}`,
    event: "content.delete_template",
    before,
  });

  revalidatePath("/admin/plantillas");
  redirect("/admin/plantillas?trashed=1");
}
