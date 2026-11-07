/**
 * Instrumentación del servidor (Next 16).
 *
 * Observabilidad en dos capas:
 * 1. SIEMPRE: loguea errores de petición como JSON estructurado (visible en
 *    Vercel Runtime Logs). No registra cabeceras ni cuerpos: podrían contener
 *    credenciales (cookie de sesión, tokens).
 * 2. OPCIONAL (sin DSN no hace nada): Sentry vía NEXT_PUBLIC_SENTRY_DSN
 *    (mismo DSN público en web y servidor; no es un secreto). El wrapper de
 *    next.config.ts habilita además el tunnel same-origin /monitoring.
 */

export async function register(): Promise<void> {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    await import("./sentry.server.config");
  }
}

export async function onRequestError(
  error: unknown,
  request: { method?: string; path?: string },
  context: { routePath?: string; routeType?: string; renderSource?: string },
): Promise<void> {
  const err = error as (Error & { digest?: string }) | undefined;
  console.error(
    JSON.stringify({
      level: "error",
      msg: "server request error",
      err: err?.message ?? String(error),
      digest: err?.digest,
      method: request?.method,
      path: request?.path,
      route: context?.routePath,
      routeType: context?.routeType,
    }),
  );
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, {
      tags: {
        route: context?.routePath,
        routeType: context?.routeType,
        renderSource: context?.renderSource,
      },
    });
  }
}
