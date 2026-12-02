"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { csv, idOrThrow, lines, num, str } from "@/lib/form-helpers";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import { certificationSchema, educationSchema, experienceSchema } from "@/lib/validation";

/** Acciones de servidor: experiencia, educación y certificaciones.
 * Todas exigen sesión válida y dejan registro en la auditoría. */

export async function saveExperience(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    period: str(formData, "period"),
    role: str(formData, "role"),
    company: str(formData, "company"),
    highlights: lines(formData, "highlights"),
    responsibilities: lines(formData, "responsibilities"),
    achievements: lines(formData, "achievements"),
    skillsUsed: csv(formData, "skillsUsed"),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = experienceSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/experiencia?error=invalid");
  }
  const values = { ...parsed.data };

  const db = await getDb();
  if (id) {
    const before = (
      await db.select().from(t.experience).where(eq(t.experience.id, id)).limit(1)
    )[0];
    await db.update(t.experience).set(values).where(eq(t.experience.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "experiencia",
      detail: values.role,
      event: "content.update_experience",
      before,
      after: values,
    });
  } else {
    await db.insert(t.experience).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "experiencia",
      detail: values.role,
      event: "content.create_experience",
      after: values,
    });
  }

  revalidatePath("/admin/experiencia");
  await updateTagsWithWebhook("experience");
  redirect("/admin/experiencia?saved=1");
}

export async function deleteExperience(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/experiencia");
  const db = await getDb();
  const before = (await db.select().from(t.experience).where(eq(t.experience.id, id)).limit(1))[0];
  await db.update(t.experience).set({ deletedAt: new Date() }).where(eq(t.experience.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "experiencia",
    detail: `#${id}`,
    event: "content.delete_experience",
    before,
  });
  revalidatePath("/admin/experiencia");
  await updateTagsWithWebhook("experience");
  redirect("/admin/experiencia?trashed=1");
}

// ── Educación ───────────────────────────────────────────────────────────────

export async function saveEducation(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    period: str(formData, "period"),
    degree: str(formData, "degree"),
    school: str(formData, "school"),
    note: str(formData, "note"),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = educationSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/educacion?error=invalid");
  }
  const values = { ...parsed.data };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.education).where(eq(t.education.id, id)).limit(1))[0];
    await db.update(t.education).set(values).where(eq(t.education.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "educación",
      detail: values.degree,
      event: "content.update_education",
      before,
      after: values,
    });
  } else {
    await db.insert(t.education).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "educación",
      detail: values.degree,
      event: "content.create_education",
      after: values,
    });
  }

  revalidatePath("/admin/educacion");
  await updateTagsWithWebhook("education", "certifications", "languages");
  redirect("/admin/educacion?saved=1");
}

export async function deleteEducation(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/educacion");
  const db = await getDb();
  const before = (await db.select().from(t.education).where(eq(t.education.id, id)).limit(1))[0];
  await db.update(t.education).set({ deletedAt: new Date() }).where(eq(t.education.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "educación",
    detail: `#${id}`,
    event: "content.delete_education",
    before,
  });
  revalidatePath("/admin/educacion");
  await updateTagsWithWebhook("education", "certifications", "languages");
  redirect("/admin/educacion?trashed=1");
}

// ── Certificaciones ─────────────────────────────────────────────────────────

export async function saveCertification(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    name: str(formData, "name"),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = certificationSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/educacion?error=invalid");
  }
  const { name, sortOrder } = parsed.data;

  const db = await getDb();
  if (id) {
    const before = (
      await db.select().from(t.certifications).where(eq(t.certifications.id, id)).limit(1)
    )[0];
    await db.update(t.certifications).set({ name, sortOrder }).where(eq(t.certifications.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "certificación",
      detail: name,
      event: "content.update_certification",
      before,
      after: { name, sortOrder },
    });
  } else {
    await db.insert(t.certifications).values({ name, sortOrder });
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "certificación",
      detail: name,
      event: "content.create_certification",
      after: { name, sortOrder },
    });
  }

  revalidatePath("/admin/educacion");
  await updateTagsWithWebhook("education", "certifications", "languages");
  redirect("/admin/educacion?saved=1");
}

export async function deleteCertification(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/educacion");
  const db = await getDb();
  const before = (
    await db.select().from(t.certifications).where(eq(t.certifications.id, id)).limit(1)
  )[0];
  await db
    .update(t.certifications)
    .set({ deletedAt: new Date() })
    .where(eq(t.certifications.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "certificación",
    detail: `#${id}`,
    event: "content.delete_certification",
    before,
  });
  revalidatePath("/admin/educacion");
  await updateTagsWithWebhook("education", "certifications", "languages");
  redirect("/admin/educacion?trashed=1");
}
