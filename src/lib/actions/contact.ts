"use server";

import { headers } from "next/headers";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import {
  clientIp,
  consumeRateLimit,
  contactRateLimitPerHour,
  rateLimitKey,
} from "@/lib/rate-limit";
import { contactSchema } from "@/lib/validation";

export type ContactField = "name" | "email" | "body";

/** Public endpoint: creates messages, never reads or changes their status. */
export type ContactState = { ok?: boolean; error?: string; field?: ContactField };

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
    const issue = parsed.error.issues[0];
    const path = issue?.path[0];
    const field = path === "name" || path === "email" || path === "body" ? path : undefined;
    return { error: issue?.message ?? "Datos inválidos.", field };
  }

  const { name, email, body } = parsed.data;

  // Límite por hora por IP configurable vía CONTACT_RATE_LIMIT_PER_HOUR (defecto: 5).
  const headerList = await headers();
  const allowed = await consumeRateLimit(
    rateLimitKey("contact", clientIp(headerList)),
    contactRateLimitPerHour(),
    60 * 60 * 1000,
  );
  if (!allowed) {
    return { error: "Demasiados mensajes enviados. Intenta más tarde." };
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
