/**
 * Telemetría anónima del asistente IA en `analytics_events`.
 *
 * Política estricta de privacidad: nunca almacena texto libre, preguntas ni PII.
 * Solo persiste tipo de evento (`assistant_feedback` / `assistant_fallback`),
 * etiqueta acotada (`up`, `down`, `retrieval`, `llm`) y ruta del sitio.
 */
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { analyticsEvents } from "@/db/schema";

export type AssistantTelemetryKind = "assistant_feedback" | "assistant_fallback";

const SAFE_PATH = /^\/[A-Za-z0-9\-/#]*$/;

export function sanitizeTelemetryPath(path: string | null | undefined): string {
  if (!path || path.length > 120 || !SAFE_PATH.test(path)) return "/";
  return path.split("#")[0] || "/";
}

export async function recordAssistantEvent(
  kind: AssistantTelemetryKind,
  label: string,
  path?: string | null,
): Promise<void> {
  const safeLabel = label.slice(0, 32);
  const safePath = sanitizeTelemetryPath(path);
  const now = Date.now();
  try {
    const db = await getDb();
    await db.insert(analyticsEvents).values({
      id: randomUUID(),
      visitorId: "assistant",
      sessionId: "assistant",
      pageId: "assistant",
      name: kind,
      path: safePath,
      label: safeLabel,
      source: "Asistente IA",
      campaign: "",
      device: "server",
      browser: "assistant",
      country: "Desconocido",
      value: 0,
      activeSeconds: 0,
      scrollDepth: 0,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    // Telemetría no bloqueante: si la BD no está disponible el asistente sigue respondiendo.
  }
}
