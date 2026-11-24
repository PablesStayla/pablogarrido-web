"use server";

import { headers } from "next/headers";
import type { z } from "zod";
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

const CONTACT_FIELDS = new Set<string>(["name", "email", "body"]);

function formValue(formData: FormData, key: string): string {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw : "";
}

function contactFieldOf(issue: z.ZodIssue | undefined): ContactField | undefined {
  const path = issue ? String(issue.path[0] ?? "") : "";
  return CONTACT_FIELDS.has(path) ? (path as ContactField) : undefined;
}

function contactValidationError(error: z.ZodError): ContactState {
  const issue = error.issues[0];
  return {
    error: issue ? issue.message : "Datos inválidos.",
    field: contactFieldOf(issue),
  };
}

async function isContactRateLimited(): Promise<boolean> {
  const headerList = await headers();
  const allowed = await consumeRateLimit(
    rateLimitKey("contact", clientIp(headerList)),
    contactRateLimitPerHour(),
    60 * 60 * 1000,
  );
  return !allowed;
}

async function persistMessage(data: {
  name: string;
  email: string;
  body: string;
}): Promise<boolean> {
  try {
    const db = await getDb();
    await db.insert(messages).values(data);
    return true;
  } catch {
    return false;
  }
}

export async function sendMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Honeypot anti-bots: si el campo oculto viene lleno, fingir éxito.
  if (formValue(formData, "empresa").trim()) return { ok: true };

  const parsed = contactSchema.safeParse({
    name: formValue(formData, "name"),
    email: formValue(formData, "email"),
    body: formValue(formData, "body"),
  });
  if (!parsed.success) return contactValidationError(parsed.error);

  if (await isContactRateLimited()) {
    return { error: "Demasiados mensajes enviados. Intenta más tarde." };
  }

  const saved = await persistMessage(parsed.data);
  if (!saved) {
    return {
      error: "No se pudo enviar el mensaje en este momento. Escríbeme directo a mi correo.",
    };
  }
  return { ok: true };
}
