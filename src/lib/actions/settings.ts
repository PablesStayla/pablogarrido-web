"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { adminGetSettings } from "@/lib/data";
import { str } from "@/lib/form-helpers";
import { hashPassword, verifyPassword } from "@/lib/password";
import { updateTagsWithWebhook } from "@/lib/revalidate-web";
import { changePasswordSchema, settingsSchema } from "@/lib/validation";

/** Acciones de servidor: ajustes del sitio y contraseña.
 * Todas exigen sesión válida y dejan registro en la auditoría. */

export async function saveSettings(formData: FormData) {
  const user = await requireAdminSession();
  const raw = {
    name: str(formData, "name"),
    title: str(formData, "title"),
    tagline: str(formData, "tagline"),
    location: str(formData, "location"),
    email: str(formData, "email"),
    linkedin: str(formData, "linkedin"),
    github: str(formData, "github"),
    availability: str(formData, "availability"),
    aboutHeading: str(formData, "aboutHeading"),
    aboutP1: str(formData, "aboutP1"),
    aboutP2: str(formData, "aboutP2"),
    aboutP3: str(formData, "aboutP3"),
  };
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/ajustes?error=invalid");
  }
  const values = { ...parsed.data, updatedAt: new Date() };

  const db = await getDb();
  const before = await adminGetSettings();
  await db.update(t.settings).set(values).where(eq(t.settings.id, 1));
  await audit({
    userEmail: user.email,
    action: "actualizó",
    entity: "ajustes del sitio",
    event: "content.save_settings",
    before,
    after: values,
  });
  revalidatePath("/admin/ajustes");
  await updateTagsWithWebhook("settings");
  redirect("/admin/ajustes?saved=1");
}

export async function changePassword(formData: FormData) {
  const user = await requireAdminSession();
  const raw = {
    current: str(formData, "current"),
    next: str(formData, "next"),
  };
  const parsed = changePasswordSchema.safeParse(raw);
  if (!parsed.success) {
    redirect("/admin/ajustes?error=invalid");
  }
  const { current, next } = parsed.data;

  const db = await getDb();
  const row = (await db.select().from(t.users).where(eq(t.users.email, user.email)).limit(1))[0];

  if (!row || !(await verifyPassword(current, row.passwordHash))) {
    redirect("/admin/ajustes?error=password-wrong");
  }

  // Incrementa el epoch: revoca todas las sesiones emitidas con el anterior.
  const nextEpoch = row.sessionEpoch + 1;

  await db
    .update(t.users)
    .set({ passwordHash: await hashPassword(next), sessionEpoch: nextEpoch })
    .where(eq(t.users.id, row.id));
  await audit({
    userEmail: user.email,
    action: "actualizó",
    entity: "contraseña",
    event: "auth.change_password",
  });

  // Re-emite la cookie de ESTA sesión con el nuevo epoch (las demás quedan revocadas).
  const store = await cookies();
  store.set(
    SESSION_COOKIE,
    await createSessionToken({ email: user.email, name: user.name, epoch: nextEpoch }),
    sessionCookieOptions,
  );

  redirect("/admin/ajustes?saved=password");
}
