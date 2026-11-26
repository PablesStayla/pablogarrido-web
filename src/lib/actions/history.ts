"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { isRestorableEvent, type VersionRecord } from "@/lib/content-history";
import { adminContentVersion } from "@/lib/data";
import { num, str } from "@/lib/form-helpers";
import type { WebCacheTag } from "@/lib/revalidate-core";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import {
  certificationSchema,
  courseSchema,
  educationSchema,
  experienceSchema,
  languageSchema,
  lessonSchema,
  projectSchema,
  settingsSchema,
  skillSchema,
  templateSchema,
} from "@/lib/validation";

type RestoreResult = {
  current: unknown;
  restored: VersionRecord;
  tags: WebCacheTag[];
};

type RestoreHandler = (
  db: Db,
  before: VersionRecord,
  id: number,
  back: string,
) => Promise<RestoreResult>;

async function restoreProject(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = projectSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, updatedAt: new Date(), deletedAt: null };
  const current = (await db.select().from(t.projects).where(eq(t.projects.id, id)).limit(1))[0];
  if (current) await db.update(t.projects).set(values).where(eq(t.projects.id, id));
  else await db.insert(t.projects).values({ id, ...values });
  return { current, restored: values, tags: ["projects"] as WebCacheTag[] };
}

async function restoreExperience(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = experienceSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, deletedAt: null };
  const current = (await db.select().from(t.experience).where(eq(t.experience.id, id)).limit(1))[0];
  if (current) await db.update(t.experience).set(values).where(eq(t.experience.id, id));
  else await db.insert(t.experience).values({ id, ...values });
  return { current, restored: values, tags: ["experience"] as WebCacheTag[] };
}

async function restoreEducation(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = educationSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, deletedAt: null };
  const current = (await db.select().from(t.education).where(eq(t.education.id, id)).limit(1))[0];
  if (current) await db.update(t.education).set(values).where(eq(t.education.id, id));
  else await db.insert(t.education).values({ id, ...values });
  return {
    current,
    restored: values,
    tags: ["education", "certifications", "languages"] as WebCacheTag[],
  };
}

async function restoreCertification(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = certificationSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, deletedAt: null };
  const current = (
    await db.select().from(t.certifications).where(eq(t.certifications.id, id)).limit(1)
  )[0];
  if (current) await db.update(t.certifications).set(values).where(eq(t.certifications.id, id));
  else await db.insert(t.certifications).values({ id, ...values });
  return {
    current,
    restored: values,
    tags: ["education", "certifications", "languages"] as WebCacheTag[],
  };
}

async function restoreLanguage(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = languageSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, deletedAt: null };
  const current = (await db.select().from(t.languages).where(eq(t.languages.id, id)).limit(1))[0];
  if (current) await db.update(t.languages).set(values).where(eq(t.languages.id, id));
  else await db.insert(t.languages).values({ id, ...values });
  return {
    current,
    restored: values,
    tags: ["education", "certifications", "languages"] as WebCacheTag[],
  };
}

async function restoreSkill(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = skillSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, deletedAt: null };
  const current = (await db.select().from(t.skills).where(eq(t.skills.id, id)).limit(1))[0];
  if (current) await db.update(t.skills).set(values).where(eq(t.skills.id, id));
  else await db.insert(t.skills).values({ id, ...values });
  return { current, restored: values, tags: ["skills"] as WebCacheTag[] };
}

async function restoreCourse(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = courseSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, updatedAt: new Date(), deletedAt: null };
  const current = (await db.select().from(t.courses).where(eq(t.courses.id, id)).limit(1))[0];
  if (current) await db.update(t.courses).set(values).where(eq(t.courses.id, id));
  else await db.insert(t.courses).values({ id, ...values });
  return { current, restored: values, tags: ["courses"] as WebCacheTag[] };
}

async function restoreLesson(db: Db, before: VersionRecord, id: number, back: string) {
  const courseId = Number(before.courseId);
  const parsed = lessonSchema.safeParse(before);
  if (!parsed.success || !id || !courseId) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, courseId, updatedAt: new Date(), deletedAt: null };
  const current = (await db.select().from(t.lessons).where(eq(t.lessons.id, id)).limit(1))[0];
  if (current) await db.update(t.lessons).set(values).where(eq(t.lessons.id, id));
  else await db.insert(t.lessons).values({ id, ...values });
  return { current, restored: values, tags: ["courses"] as WebCacheTag[] };
}

async function restoreTemplate(db: Db, before: VersionRecord, id: number, back: string) {
  const parsed = templateSchema.safeParse(before);
  if (!parsed.success || !id) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, updatedAt: new Date(), deletedAt: null };
  const current = (await db.select().from(t.templates).where(eq(t.templates.id, id)).limit(1))[0];
  if (current) await db.update(t.templates).set(values).where(eq(t.templates.id, id));
  else await db.insert(t.templates).values({ id, ...values });
  return { current, restored: values, tags: ["courses"] as WebCacheTag[] };
}

async function restoreSettings(db: Db, before: VersionRecord, _id: number, back: string) {
  const parsed = settingsSchema.safeParse(before);
  if (!parsed.success) redirect(`${back}?error=invalid`);
  const values = { ...parsed.data, updatedAt: new Date() };
  const current = (await db.select().from(t.settings).where(eq(t.settings.id, 1)).limit(1))[0];
  await db.update(t.settings).set(values).where(eq(t.settings.id, 1));
  return { current, restored: values, tags: ["settings"] as WebCacheTag[] };
}

const HANDLERS: Record<string, RestoreHandler> = {
  "content.save_settings": restoreSettings,
  "content.update_project": restoreProject,
  "content.delete_project": restoreProject,
  "content.update_experience": restoreExperience,
  "content.delete_experience": restoreExperience,
  "content.update_education": restoreEducation,
  "content.delete_education": restoreEducation,
  "content.update_certification": restoreCertification,
  "content.delete_certification": restoreCertification,
  "content.update_language": restoreLanguage,
  "content.delete_language": restoreLanguage,
  "content.update_skill": restoreSkill,
  "content.delete_skill": restoreSkill,
  "content.update_course": restoreCourse,
  "content.delete_course": restoreCourse,
  "content.update_lesson": restoreLesson,
  "content.delete_lesson": restoreLesson,
  "content.update_template": restoreTemplate,
  "content.delete_template": restoreTemplate,
};

/**
 * Restaura el estado anterior guardado en una entrada de auditoría.
 * Solo acepta eventos de la whitelist y revalida el JSON con Zod antes de
 * escribir; el propio rollback queda auditado (`content.restore_version`).
 */
/** Solo rutas del panel: un `back` externo cae al historial. */
function destinoDeVuelta(formData: FormData): string {
  const requested = str(formData, "back");
  return requested.startsWith("/admin") ? requested : "/admin/historial";
}

/** Versión con estado previo, evento restaurable y manejador; si no, redirige. */
async function versionRestaurable(auditId: number, back: string) {
  const version = await adminContentVersion(auditId);
  if (!version?.before || !isRestorableEvent(version.event)) {
    redirect(`${back}?error=invalid`);
  }
  const handler = HANDLERS[version.event];
  if (!handler) redirect(`${back}?error=invalid`);
  // `before` se devuelve aparte: el estrechamiento a no nulo no sale de esta función.
  return { version, before: version.before, handler };
}

export async function restoreContentVersion(formData: FormData) {
  const user = await requireAdminSession();
  const auditId = num(formData, "auditId");
  const back = destinoDeVuelta(formData);
  if (!auditId) redirect(`${back}?error=missing-id`);

  const { version, before, handler } = await versionRestaurable(auditId, back);
  const db = await getDb();
  const id = Number(before.id);
  const { current, restored, tags } = await handler(db, before, id, back);

  await audit({
    userEmail: user.email,
    action: "restauró",
    entity: version.entity,
    detail: `versión #${version.id}`,
    event: "content.restore_version",
    before: current,
    after: restored,
  });
  await updateTagsWithWebhook(...tags);
  revalidatePath(back);
  redirect(`${back}?saved=1`);
}
