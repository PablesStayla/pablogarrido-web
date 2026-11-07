/**
 * Sentry (servidor, runtime nodejs). Sin NEXT_PUBLIC_SENTRY_DSN no inicializa:
 * el sitio sigue funcionando con logs estructurados (ver instrumentation.ts).
 *
 * Privacidad: sendDefaultPii=false + beforeSend recorta query/headers.
 * El widget del asistente no envía contenido de conversación a Sentry.
 */

import type { ErrorEvent } from "@sentry/nextjs";
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

function scrubRequest(event: ErrorEvent): ErrorEvent {
  const request = event.request;
  if (request?.url) {
    try {
      const url = new URL(request.url, "http://local");
      url.search = "";
      request.url = request.url.startsWith("http") ? url.toString() : `${url.pathname}${url.hash}`;
    } catch {
      // URL irparseable: borrarla entera antes que adivinar.
      delete event.request;
      return event;
    }
  }
  if (request) {
    delete request.headers;
    delete request.cookies;
    delete request.data;
  }
  return event;
}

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
    beforeSend: scrubRequest,
  });
}
