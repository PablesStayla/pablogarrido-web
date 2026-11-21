"use server";

import { headers } from "next/headers";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { contactSchema } from "@/lib/validation";

/** Public endpoint: creates messages, never reads or changes their status. */
export type ContactState = { ok?: boolean; error?: string };

export async function sendMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const honeypot = String(formData.get("empresa") ?? "").trim();

  // Honeypot anti-bots: si el campo oculto viene lleno, fingir éxito.
  if (honeypot) return { ok: true };

  const parsed = contactSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    body: String(formData.get("body") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const { name, email, body } = parsed.data;

  // 5 envíos / hora por IP (después del honeypot: los bots no consumen).
  const headerList = await headers();
  try {
    const allowed = await consumeRateLimit(
      rateLimitKey("contact", clientIp(headerList)),
      5,
      60 * 60 * 1000,
    );
    if (!allowed) {
      return { error: "Demasiados mensajes enviados. Intenta más tarde." };
    }
  } catch {
    // Rate limit no disponible en entorno sin BD: continuar sin bloquear.
  }

  try {
    const db = await getDb();
    await db.insert(messages).values({ name, email, body });
  } catch {
    return {
      error: "No se pudo enviar el mensaje en este momento. Escríbeme directo a mi correo.",
    };
  }

  return { ok: true };
}
