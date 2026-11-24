"use server";

import { eq, not } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { messageIdSchema } from "@/lib/validation";

/** Privileged messaging actions. Only imported from the admin application. */

function parseMessageIdOrRedirect(formData: FormData): number {
  const parsed = messageIdSchema.safeParse(formData.get("id"));
  if (!parsed.success) redirect("/admin/mensajes?error=invalid");
  return parsed.data;
}

export async function toggleMessageRead(formData: FormData) {
  const user = await requireAdminSession();
  const id = parseMessageIdOrRedirect(formData);

  const db = await getDb();
  const row = (await db.select().from(messages).where(eq(messages.id, id)).limit(1))[0];
  if (row) {
    await db
      .update(messages)
      .set({ read: not(messages.read) })
      .where(eq(messages.id, id));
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
  const id = parseMessageIdOrRedirect(formData);
  const db = await getDb();
  await db.delete(messages).where(eq(messages.id, id));
  await audit({
    userEmail: user.email,
    action: "eliminó",
    entity: "mensaje",
    detail: `#${id}`,
    event: "message.delete",
  });
  revalidatePath("/admin");
  revalidatePath("/admin/mensajes");
  redirect("/admin/mensajes");
}

/** Marca todos los mensajes sin leer como leídos en una sola operación. */
export async function markAllMessagesRead() {
  const user = await requireAdminSession();
  const db = await getDb();
  const updated = await db
    .update(messages)
    .set({ read: true })
    .where(eq(messages.read, false))
    .returning({ id: messages.id });

  if (updated.length > 0) {
    await audit({
      userEmail: user.email,
      action: "marcó todos como leídos",
      entity: "mensaje",
      detail: `${updated.length} mensajes`,
      event: "message.mark_all_read",
      after: { count: updated.length },
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/mensajes");
  redirect("/admin/mensajes?markedRead=1");
}

/** Elimina todos los mensajes ya leídos para mantener la bandeja limpia. */
export async function deleteReadMessages() {
  const user = await requireAdminSession();
  const db = await getDb();
  const deleted = await db
    .delete(messages)
    .where(eq(messages.read, true))
    .returning({ id: messages.id });

  if (deleted.length > 0) {
    await audit({
      userEmail: user.email,
      action: "eliminó leídos",
      entity: "mensaje",
      detail: `${deleted.length} mensajes`,
      event: "message.delete_read",
      after: { count: deleted.length },
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/mensajes");
  redirect("/admin/mensajes?deleted=1");
}
