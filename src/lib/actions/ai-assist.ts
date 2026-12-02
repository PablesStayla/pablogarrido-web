"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { assistMessage, type MessageAssistOutcome } from "@/lib/assistant/admin-ai";
import { audit } from "@/lib/audit";
import { messageIdSchema } from "@/lib/validation";

/**
 * Acciones de la IA integrada del panel. Solo proponen texto: nunca envían
 * correos ni modifican contenido. Exigen sesión de administrador.
 */

/** Resume un mensaje de contacto y propone un borrador de respuesta. */
export async function assistMessageAction(rawId: number): Promise<MessageAssistOutcome> {
  const user = await requireAdminSession();
  const parsed = messageIdSchema.safeParse(rawId);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const db = await getDb();
  const row = (
    await db
      .select({ body: messages.body })
      .from(messages)
      .where(eq(messages.id, parsed.data))
      .limit(1)
  )[0];
  if (!row) return { ok: false, error: "invalid" };

  const outcome = await assistMessage(row.body);
  // Auditoría sin contenido: solo qué mensaje y cómo terminó.
  await audit({
    userEmail: user.email,
    action: "pidió resumen y borrador con IA",
    entity: "mensaje",
    detail: `#${parsed.data}`,
    event: outcome.ok ? "ai.message_assist" : "ai.message_assist_error",
  });
  return outcome;
}
