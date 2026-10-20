/**
 * Middleware de Next.js para API versioning y headers de seguridad.
 *
 * API Versioning:
 *   - Lee el encabezado `API-Version` o el query param `api-version`.
 *   - Versiones soportadas: "1" (actual), "2" (beta).
 *   - Si no se especifica, asume versión "1".
 *   - Agrega el encabezado `API-Version` a todas las respuestas de API.
 *   - Agrega `Deprecation` y `Sunset` headers para versiones obsoletas.
 *
 * Security headers:
 *   - X-Content-Type-Options: nosniff
 *   - X-Frame-Options: DENY
 *   - Referrer-Policy: strict-origin-when-cross-origin
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SUPPORTED_API_VERSIONS = ["1", "2"];
const DEFAULT_API_VERSION = "1";
const DEPRECATED_API_VERSIONS = ["1"]; // v1 deprecada cuando v2 esté estable

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Solo aplicar a rutas de API
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Determinar versión de API
  const apiVersion =
    request.headers.get("api-version") ||
    request.nextUrl.searchParams.get("api-version") ||
    DEFAULT_API_VERSION;

  const versionIsSupported = SUPPORTED_API_VERSIONS.includes(apiVersion);
  const versionIsDeprecated = DEPRECATED_API_VERSIONS.includes(apiVersion);

  // Si la versión no es soportada, retornar 400
  if (!versionIsSupported) {
    return NextResponse.json(
      {
        error: `API version "${apiVersion}" no soportada`,
        supported: SUPPORTED_API_VERSIONS,
        default: DEFAULT_API_VERSION,
      },
      { status: 400 },
    );
  }

  // Continuar con la respuesta
  const response = NextResponse.next();

  // Agregar encabezado de versión de API
  response.headers.set("API-Version", apiVersion);

  // Si la versión está deprecada, agregar headers de deprecación
  if (versionIsDeprecated) {
    response.headers.set("Deprecation", "true");
    response.headers.set(
      "Sunset",
      new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    );
  }

  // Security headers para respuestas de API
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set(
    "Referrer-Policy",
    "strict-origin-when-cross-origin",
  );

  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};
