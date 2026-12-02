/**
 * Instrumentación del servidor de administración (mismo patrón que la web):
 * logs JSON estructurados para Vercel Runtime Logs, sin cabeceras ni cuerpos.
 */

import { requestIdFromHeaders } from "@/lib/request-id";

export function register() {
  // Nada que inicializar: la observabilidad actual son logs estructurados.
}

function errorDetails(error: unknown): { err: string; digest?: string } {
  if (error instanceof Error) {
    const digest = (error as Error & { digest?: string }).digest;
    return { err: error.message, digest };
  }
  return { err: String(error) };
}

export async function onRequestError(
  error: unknown,
  request: {
    method?: string;
    path?: string;
    headers?: Record<string, string | string[] | undefined>;
  } = {},
  context: { routePath?: string; routeType?: string; renderSource?: string } = {},
): Promise<void> {
  const details = errorDetails(error);
  console.error(
    JSON.stringify({
      level: "error",
      msg: "server request error",
      ...details,
      requestId: requestIdFromHeaders(request.headers),
      method: request.method,
      path: request.path,
      route: context.routePath,
      routeType: context.routeType,
    }),
  );
}
