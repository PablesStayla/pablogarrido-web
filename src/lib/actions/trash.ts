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

type SoftDeletableTable =
  | typeof t.projects
  | typeof t.courses
  | typeof t.templates
  | typeof t.experience
  | typeof t.education
  | typeof t.certifications
  | typeof t.skills
  | typeof t.languages;

const TRASH_TABLES: Record<TrashTable, SoftDeletableTable> = {
  project: t.projects,
  course: t.courses,
  template: t.templates,
  experience: t.experience,
  education: t.education,
  certification: t.certifications,
  skill: t.skills,
  language: t.languages,
};

async function findTrashRow(db: Db, table: TrashTable, id: number): Promise<unknown> {
  const target = TRASH_TABLES[table];
  const rows = await db
    .select()
    .from(target)
    .where(and(eq(target.id, id), isNotNull(target.deletedAt)))
    .limit(1);
  return rows[0];
}

async function restoreCourseRow(db: Db, id: number): Promise<void> {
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
}

async function restoreRow(db: Db, table: TrashTable, id: number): Promise<void> {
  if (table === "course") {
    await restoreCourseRow(db, id);
    return;
  }
  const target = TRASH_TABLES[table];
  await db
    .update(target)
    .set({ deletedAt: null })
    .where(and(eq(target.id, id), isNotNull(target.deletedAt)));
}

async function purgeRow(db: Db, table: TrashTable, id: number): Promise<void> {
  if (table === "course") {
    await db.delete(t.lessons).where(eq(t.lessons.courseId, id));
  }
  const target = TRASH_TABLES[table];
  await db.delete(target).where(and(eq(target.id, id), isNotNull(target.deletedAt)));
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
