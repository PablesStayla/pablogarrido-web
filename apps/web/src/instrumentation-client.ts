/**
 * Sentry (navegador). El widget del asistente reporta feedback y errores vía
 * /api/assistant/feedback (sin contenido de conversación); este cliente captura
 * errores JS no manejados y trazas ligeras (10%).
 *
 * Sin NEXT_PUBLIC_SENTRY_DSN válido no inicializa: el sitio funciona igual y
 * CSP no necesita abrir connect-src (los sobres salen por el túnel seguro
 * same-origin `/monitoring`).
 */
import * as Sentry from "@sentry/nextjs";
import { buildSentryBaseOptions, resolveSentryDsn } from "@/lib/sentry";

const dsn = resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

if (dsn) {
  Sentry.init(buildSentryBaseOptions({ dsn, isClient: true }));
}

export const onRouterTransitionStart = dsn ? Sentry.captureRouterTransitionStart : () => undefined;
