/**
 * Sentry (navegador). El widget del asistente reporta feedback y errores vía
 * /api/assistant/feedback (sin contenido de conversación); este cliente captura
 * errores JS no manejados y trazas ligeras (10%).
 *
 * Sin NEXT_PUBLIC_SENTRY_DSN no inicializa: el sitio funciona igual y CSP no
 * necesita abrir connect-src (el SDK usa el tunnel same-origin /monitoring).
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
      genAI: { inputs: false, outputs: false },
    },
  });
}
