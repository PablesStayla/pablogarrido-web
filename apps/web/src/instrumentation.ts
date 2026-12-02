/**
 * Instrumentación del servidor (Next 16).
 *
 * Observabilidad en dos capas:
 * 1. SIEMPRE: loguea errores de petición como JSON estructurado (visible en
 *    Vercel Runtime Logs). No registra cabeceras ni cuerpos: podrían contener
 *    credenciales (cookie de sesión, tokens).
 * 2. OPCIONAL (sin DSN válido no hace nada): Sentry vía NEXT_PUBLIC_SENTRY_DSN
 *    (mismo DSN público en web y servidor; no es un secreto). El túnel seguro
 *    same-origin `/monitoring` (`apps/web/src/app/monitoring/route.ts`) reenvía
 *    los sobres del navegador sin abrir `connect-src` en CSP.
 */

import { requestIdFromHeaders } from "@/lib/request-id";
import { resolveSentryDsn } from "@/lib/sentry";

interface RequestErrorInfo {
  method?: string;
  path?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface RequestErrorContext {
  routerKind?: string;
  routePath?: string;
  routeType?: string;
  renderSource?: string;
}

export async function register(): Promise<void> {
  if (!resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)) return;
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
    return;
  }
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
}

function logStructuredRequestError(
  error: unknown,
  request: RequestErrorInfo,
  context: RequestErrorContext,
): void {
  const err = error as (Error & { digest?: string }) | undefined;
  console.error(
    JSON.stringify({
      level: "error",
      msg: "server request error",
      err: err?.message ?? String(error),
      digest: err?.digest,
      requestId: requestIdFromHeaders(request.headers),
      method: request.method,
      path: request.path,
      route: context.routePath,
      routeType: context.routeType,
    }),
  );
}

function normalizeRequestInfo(request: RequestErrorInfo) {
  return {
    path: request.path ?? "",
    method: request.method ?? "GET",
    // Cabeceras vacías a propósito para evitar fuga de cookies o tokens.
    headers: {},
  };
}

function normalizeErrorContext(context: RequestErrorContext) {
  return {
    routerKind: context.routerKind ?? "App Router",
    routePath: context.routePath ?? "",
    routeType: context.routeType ?? "render",
  };
}

export async function onRequestError(
  error: unknown,
  request: RequestErrorInfo,
  context: RequestErrorContext,
): Promise<void> {
  logStructuredRequestError(error, request, context);
  if (!resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(error, normalizeRequestInfo(request), normalizeErrorContext(context));
}
