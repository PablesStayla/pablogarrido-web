import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/**
 * Middleware unificado de Next.js 16:
 *  1. Protege rutas /admin con sesión de administrador (proxy existente).
 *  2. API versioning para rutas /api: lee encabezado API-Version o query param api-version,
 *     agrega encabezado API-Version a respuestas, headers de seguridad y deprecación.
 *
 * Next.js 16 permite un solo archivo de middleware/proxy. Este archivo cumple ambos roles.
 */

const SUPPORTED_API_VERSIONS = ["1", "2"];
const DEFAULT_API_VERSION = "1";
const DEPRECATED_API_VERSIONS = ["1"];

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set(
    "Referrer-Policy",
    "strict-origin-when-cross-origin",
  );
  return response;
}

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── API versioning y security headers para /api/:path* ──
  if (pathname.startsWith("/api/")) {
    const apiVersion =
      request.headers.get("api-version") ||
      request.nextUrl.searchParams.get("api-version") ||
      DEFAULT_API_VERSION;

    const versionIsSupported = SUPPORTED_API_VERSIONS.includes(apiVersion);
    const versionIsDeprecated = DEPRECATED_API_VERSIONS.includes(apiVersion);

    if (!versionIsSupported) {
      const response = NextResponse.json(
        {
          error: `API version "${apiVersion}" no soportada`,
          supported: SUPPORTED_API_VERSIONS,
          default: DEFAULT_API_VERSION,
        },
        { status: 400 },
      );
      return applySecurityHeaders(response);
    }

    const response = NextResponse.next();
    response.headers.set("API-Version", apiVersion);

    if (versionIsDeprecated) {
      response.headers.set("Deprecation", "true");
      response.headers.set(
        "Sunset",
        new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      );
    }

    return applySecurityHeaders(response);
  }

  // ── Protección de rutas /admin con sesión ──
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Página de login: si ya hay sesión, al panel
  if (pathname === "/admin/login") {
    if (session) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // Resto de /admin: exige sesión válida
  if (!session) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/:path*"],
};
