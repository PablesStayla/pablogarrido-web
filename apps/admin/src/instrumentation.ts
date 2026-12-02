/**
 * Instrumentación del servidor de administración (mismo patrón que la web):
 * 1. SIEMPRE: logs JSON estructurados para Vercel Runtime Logs, sin cabeceras ni cuerpos.
 * 2. OPCIONAL (sin DSN válido no hace nada): Sentry solo en servidor vía
 *    NEXT_PUBLIC_SENTRY_DSN. No hay SDK en el navegador ni túnel `/monitoring`.
 */

import { resolveSentryDsn } from "@/lib/sentry";

interface RequestErrorInfo {
  method?: string;
  path?: string;
}

interface RequestErrorContext {
  routerKind?: string;
  routePath?: string;
  routeType?: string;
}

export async function register(): Promise<void> {
  if (!resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)) return;
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
}

function errorDetails(error: unknown): { err: string; digest?: string } {
  if (error instanceof Error) {
    const digest = (error as Error & { digest?: string }).digest;
    return { err: error.message, digest };
  }
  return { err: String(error) };
}

function logRequestError(error: unknown, request: RequestErrorInfo, context: RequestErrorContext) {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "server request error",
      ...errorDetails(error),
      method: request.method,
      path: request.path,
      route: context.routePath,
      routeType: context.routeType,
    }),
  );
}

function normalizeRequest(request: RequestErrorInfo) {
  // Cabeceras vacías a propósito: podrían llevar la cookie de sesión.
  return { path: request.path ?? "", method: request.method ?? "GET", headers: {} };
}

function normalizeContext(context: RequestErrorContext) {
  return {
    routerKind: context.routerKind ?? "App Router",
    routePath: context.routePath ?? "",
    routeType: context.routeType ?? "render",
  };
}

export async function onRequestError(
  error: unknown,
  request: RequestErrorInfo = {},
  context: RequestErrorContext = {},
): Promise<void> {
  logRequestError(error, request, context);
  if (!resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN)) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(error, normalizeRequest(request), normalizeContext(context));
}
