/**
 * Instrumentación del servidor de administración (mismo patrón que la web):
 * logs JSON estructurados para Vercel Runtime Logs, sin cabeceras ni cuerpos.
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
