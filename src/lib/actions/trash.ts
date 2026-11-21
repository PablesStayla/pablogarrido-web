"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { num, str } from "@/lib/form-helpers";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import { isTrashTable, TRASH_ENTITY, TRASH_TAG, type TrashTable } from "@/lib/trash";

/**
 * Papelera: restaurar y purgar (borrado definitivo) elementos con borrado
 * suave. Ambas acciones exigen sesión y solo operan sobre filas que ya están
 * en la papelera (`deleted_at` no nulo).
 */

async function findTrashRow(db: Db, table: TrashTable, id: number): Promise<unknown> {
  switch (table) {
    case "project":
      return (
        await db
          .select()
          .from(t.projects)
          .where(and(eq(t.projects.id, id), isNotNull(t.projects.deletedAt)))
          .limit(1)
      )[0];
    case "course":
      return (
        await db
          .select()
          .from(t.courses)
          .where(and(eq(t.courses.id, id), isNotNull(t.courses.deletedAt)))
          .limit(1)
      )[0];
    case "template":
      return (
        await db
          .select()
          .from(t.templates)
          .where(and(eq(t.templates.id, id), isNotNull(t.templates.deletedAt)))
          .limit(1)
      )[0];
    case "experience":
      return (
        await db
          .select()
          .from(t.experience)
          .where(and(eq(t.experience.id, id), isNotNull(t.experience.deletedAt)))
          .limit(1)
      )[0];
    case "education":
      return (
        await db
          .select()
          .from(t.education)
          .where(and(eq(t.education.id, id), isNotNull(t.education.deletedAt)))
          .limit(1)
      )[0];
    case "certification":
      return (
        await db
          .select()
          .from(t.certifications)
          .where(and(eq(t.certifications.id, id), isNotNull(t.certifications.deletedAt)))
          .limit(1)
      )[0];
    case "skill":
      return (
        await db
          .select()
          .from(t.skills)
          .where(and(eq(t.skills.id, id), isNotNull(t.skills.deletedAt)))
          .limit(1)
      )[0];
    case "language":
      return (
        await db
          .select()
          .from(t.languages)
          .where(and(eq(t.languages.id, id), isNotNull(t.languages.deletedAt)))
          .limit(1)
      )[0];
  }
}

async function restoreRow(db: Db, table: TrashTable, id: number): Promise<void> {
  switch (table) {
    case "project":
      await db
        .update(t.projects)
        .set({ deletedAt: null })
        .where(and(eq(t.projects.id, id), isNotNull(t.projects.deletedAt)));
      return;
    case "course": {
      // Solo reviven las lecciones que cayeron con el curso (misma marca).
      const [course] = await db
        .select({ deletedAt: t.courses.deletedAt })
        .from(t.courses)
        .where(and(eq(t.courses.id, id), isNotNull(t.courses.deletedAt)))
        .limit(1);
      if (!course?.deletedAt) return;
      await db
        .update(t.lessons)
        .set({ deletedAt: null })
        .where(and(eq(t.lessons.courseId, id), eq(t.lessons.deletedAt, course.deletedAt)));
      await db.update(t.courses).set({ deletedAt: null }).where(eq(t.courses.id, id));
      return;
    }
    case "template":
      await db
        .update(t.templates)
        .set({ deletedAt: null })
        .where(and(eq(t.templates.id, id), isNotNull(t.templates.deletedAt)));
      return;
    case "experience":
      await db
        .update(t.experience)
        .set({ deletedAt: null })
        .where(and(eq(t.experience.id, id), isNotNull(t.experience.deletedAt)));
      return;
    case "education":
      await db
        .update(t.education)
        .set({ deletedAt: null })
        .where(and(eq(t.education.id, id), isNotNull(t.education.deletedAt)));
      return;
    case "certification":
      await db
        .update(t.certifications)
        .set({ deletedAt: null })
        .where(and(eq(t.certifications.id, id), isNotNull(t.certifications.deletedAt)));
      return;
    case "skill":
      await db
        .update(t.skills)
        .set({ deletedAt: null })
        .where(and(eq(t.skills.id, id), isNotNull(t.skills.deletedAt)));
      return;
    case "language":
      await db
        .update(t.languages)
        .set({ deletedAt: null })
        .where(and(eq(t.languages.id, id), isNotNull(t.languages.deletedAt)));
      return;
  }
}

async function purgeRow(db: Db, table: TrashTable, id: number): Promise<void> {
  switch (table) {
    case "project":
      await db
        .delete(t.projects)
        .where(and(eq(t.projects.id, id), isNotNull(t.projects.deletedAt)));
      return;
    case "course":
      await db.delete(t.lessons).where(eq(t.lessons.courseId, id));
      await db.delete(t.courses).where(and(eq(t.courses.id, id), isNotNull(t.courses.deletedAt)));
      return;
    case "template":
      await db
        .delete(t.templates)
        .where(and(eq(t.templates.id, id), isNotNull(t.templates.deletedAt)));
      return;
    case "experience":
      await db
        .delete(t.experience)
        .where(and(eq(t.experience.id, id), isNotNull(t.experience.deletedAt)));
      return;
    case "education":
      await db
        .delete(t.education)
        .where(and(eq(t.education.id, id), isNotNull(t.education.deletedAt)));
      return;
    case "certification":
      await db
        .delete(t.certifications)
        .where(and(eq(t.certifications.id, id), isNotNull(t.certifications.deletedAt)));
      return;
    case "skill":
      await db.delete(t.skills).where(and(eq(t.skills.id, id), isNotNull(t.skills.deletedAt)));
      return;
    case "language":
      await db
        .delete(t.languages)
        .where(and(eq(t.languages.id, id), isNotNull(t.languages.deletedAt)));
      return;
  }
}

function readTarget(formData: FormData): { table: TrashTable; id: number } | null {
  const table = str(formData, "table");
  const id = num(formData, "id");
  if (!isTrashTable(table) || !id) return null;
  return { table, id };
}

export async function restoreFromTrash(formData: FormData) {
  const user = await requireAdminSession();
  const target = readTarget(formData);
  if (!target) redirect("/admin/papelera?error=invalid");

  const db = await getDb();
  const before = await findTrashRow(db, target.table, target.id);
  if (!before) redirect("/admin/papelera?error=missing-id");

  await restoreRow(db, target.table, target.id);
  await audit({
    userEmail: user.email,
    action: "restauró",
    entity: TRASH_ENTITY[target.table],
    detail: `#${target.id}`,
    event: `content.restore_${target.table}`,
    before,
    after: { deletedAt: null },
  });

  revalidatePath("/admin/papelera");
  await updateTagsWithWebhook(TRASH_TAG[target.table]);
  redirect("/admin/papelera?restored=1");
}

export async function purgeFromTrash(formData: FormData) {
  const user = await requireAdminSession();
  const target = readTarget(formData);
  if (!target) redirect("/admin/papelera?error=invalid");

  const db = await getDb();
  const before = await findTrashRow(db, target.table, target.id);
  if (!before) redirect("/admin/papelera?error=missing-id");

  await purgeRow(db, target.table, target.id);
  await audit({
    userEmail: user.email,
    action: "purgó",
    entity: TRASH_ENTITY[target.table],
    detail: `#${target.id}`,
    event: `content.purge_${target.table}`,
    before,
  });

  revalidatePath("/admin/papelera");
  await updateTagsWithWebhook(TRASH_TAG[target.table]);
  redirect("/admin/papelera?purged=1");
}
