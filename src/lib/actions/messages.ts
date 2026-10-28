"use server";

import { eq, not } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";

/** Privileged messaging actions. Only imported from the admin application. */

export async function toggleMessageRead(formData: FormData) {
  const user = await requireAdminSession();
  const id = Number(formData.get("id"));
  if (!id) redirect("/admin/mensajes");

  const db = await getDb();
  const row = (await db.select().from(messages).where(eq(messages.id, id)).limit(1).all())[0];
  if (row) {
    await db
      .update(messages)
      .set({ read: not(messages.read) })
      .where(eq(messages.id, id))
      .run();
    await audit({
      userEmail: user.email,
      action: row.read ? "marcó como no leído" : "marcó como leído",
      entity: "mensaje",
      detail: `#${id}`,
      event: "message.toggle_read",
      before: { read: row.read },
      after: { read: !row.read },
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/mensajes");
  redirect("/admin/mensajes");
}

export async function deleteMessage(formData: FormData) {
  const user = await requireAdminSession();
  const id = Number(formData.get("id"));
  if (id) {
    const db = await getDb();
    await db.delete(messages).where(eq(messages.id, id)).run();
    await audit({
      userEmail: user.email,
      action: "eliminó",
      entity: "mensaje",
      detail: `#${id}`,
      event: "message.delete",
    });
  }
  revalidatePath("/admin");
  revalidatePath("/admin/mensajes");
  redirect("/admin/mensajes");
}
