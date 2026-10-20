/**
 * Sistema de webhooks para el panel de administración.
 *
 * Proporciona funciones para firmar y verificar payloads de webhooks
 * usando HMAC-SHA256. El registro y entrega de webhooks requiere la
 * tabla `webhooks` en el schema de BD (pendiente de migración).
 */

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Eventos soportados por el sistema de webhooks.
 */
export const WEBHOOK_EVENTS = [
  "content.created",
  "content.updated",
  "content.deleted",
  "content.restored",
  "message.received",
  "message.read",
  "auth.login",
  "auth.logout",
  "auth.failed",
  "export.csv",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/**
 * Firma un payload para verificación de webhooks (HMAC-SHA256).
 * Retorna la firma hexadecimal.
 */
export function signWebhookPayload(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Verifica la firma de un webhook entrante usando comparación constante
 * para evitar ataques de timing.
 */
export function verifyWebhookSignature(
  secret: string,
  payload: string,
  signature: string,
): boolean {
  const expected = signWebhookPayload(secret, payload);
  if (signature.length !== expected.length) return false;
  return timingSafeEqual(
    Buffer.from(signature, "utf8"),
    Buffer.from(expected, "utf8"),
  );
}

/**
 * Genera un secreto aleatorio para un nuevo webhook.
 */
export function generateWebhookSecret(): string {
  return randomUUID();
}
