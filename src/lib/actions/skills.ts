"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { idOrThrow, num, str } from "@/lib/form-helpers";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import { languageSchema, skillSchema } from "@/lib/validation";

/** Acciones de servidor: idiomas y habilidades.
 * Todas exigen sesión válida y dejan registro en la auditoría. */

export async function saveLanguage(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    name: str(formData, "name"),
    level: str(formData, "level"),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = languageSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/educacion?error=invalid");
  }
  const values = { ...parsed.data };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.languages).where(eq(t.languages.id, id)).limit(1))[0];
    await db.update(t.languages).set(values).where(eq(t.languages.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "idioma",
      detail: values.name,
      event: "content.update_language",
      before,
      after: values,
    });
  } else {
    await db.insert(t.languages).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "idioma",
      detail: values.name,
      event: "content.create_language",
      after: values,
    });
  }

  revalidatePath("/admin/educacion");
  await updateTagsWithWebhook("education", "certifications", "languages");
  redirect("/admin/educacion?saved=1");
}

export async function deleteLanguage(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/educacion");
  const db = await getDb();
  const before = (await db.select().from(t.languages).where(eq(t.languages.id, id)).limit(1))[0];
  await db.update(t.languages).set({ deletedAt: new Date() }).where(eq(t.languages.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "idioma",
    detail: `#${id}`,
    event: "content.delete_language",
    before,
  });
  revalidatePath("/admin/educacion");
  await updateTagsWithWebhook("education", "certifications", "languages");
  redirect("/admin/educacion?trashed=1");
}

// ── Habilidades ─────────────────────────────────────────────────────────────

export async function saveSkill(formData: FormData) {
  const user = await requireAdminSession();
  const id = num(formData, "id");
  const raw = {
    kind: str(formData, "kind") === "area" ? "area" : "software",
    name: str(formData, "name"),
    sortOrder: num(formData, "sortOrder"),
  };
  const parsed = skillSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/habilidades?error=invalid");
  }
  const values = { ...parsed.data };

  const db = await getDb();
  if (id) {
    const before = (await db.select().from(t.skills).where(eq(t.skills.id, id)).limit(1))[0];
    await db.update(t.skills).set(values).where(eq(t.skills.id, id));
    await audit({
      userEmail: user.email,
      action: "actualizó",
      entity: "habilidad",
      detail: values.name,
      event: "content.update_skill",
      before,
      after: values,
    });
  } else {
    await db.insert(t.skills).values(values);
    await audit({
      userEmail: user.email,
      action: "creó",
      entity: "habilidad",
      detail: values.name,
      event: "content.create_skill",
      after: values,
    });
  }

  revalidatePath("/admin/habilidades");
  await updateTagsWithWebhook("skills");
  redirect("/admin/habilidades?saved=1");
}

export async function deleteSkill(formData: FormData) {
  const user = await requireAdminSession();
  const id = idOrThrow(formData, "/admin/habilidades");
  const db = await getDb();
  const before = (await db.select().from(t.skills).where(eq(t.skills.id, id)).limit(1))[0];
  await db.update(t.skills).set({ deletedAt: new Date() }).where(eq(t.skills.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "habilidad",
    detail: `#${id}`,
    event: "content.delete_skill",
    before,
  });
  revalidatePath("/admin/habilidades");
  await updateTagsWithWebhook("skills");
  redirect("/admin/habilidades?trashed=1");
}
