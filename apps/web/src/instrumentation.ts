/**
 * Instrumentación del servidor (Next 16). Sin dependencias de terceros:
 * loguea errores de petición como JSON estructurado (visible en Vercel
 * Runtime Logs). No registra cabeceras ni cuerpos: podrían contener
 * credenciales (cookie de sesión, tokens).
 *
 * Si en el futuro se adopta Sentry, aquí es donde se inicializa:
 * `register() { if (SENTRY_DSN está configurada) Sentry.init(...) }`.
 */

export function register() {
  // Nada que inicializar: la observabilidad actual son logs estructurados.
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
}
