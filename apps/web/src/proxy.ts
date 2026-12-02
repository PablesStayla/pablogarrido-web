import { type NextRequest, NextResponse } from "next/server";
import { buildCsp, generateNonce } from "@/lib/csp";
import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/request-id";

/**
 * Proxy de Next.js 16 para la web pública: emite una Content-Security-Policy
 * estricta y por petición, con nonce. El nonce viaja en `x-nonce` (header de
 * request) para que los layouts/páginas lo adjunten a sus scripts inline
 * (JSON-LD, script anti-parpadeo) y en la respuesta para el navegador.
 * Los scripts propios de Next reciben el nonce automáticamente desde la CSP.
 *
 * La CSP es solo de producción: en desarrollo, HMR/Turbopack necesita evaluar
 * código y la CSP estricta rompería el ciclo de edición. El `x-request-id`
 * (correlación de logs) se asigna siempre. El sitio estático (assets de
 * /_next y archivos públicos) queda fuera del matcher.
 */
export default function proxy(request: NextRequest) {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(REQUEST_ID_HEADER, requestId);

  let csp: string | null = null;
  if (process.env.NODE_ENV === "production") {
    const nonce = generateNonce();
    csp = buildCsp(nonce);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("content-security-policy", csp);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(REQUEST_ID_HEADER, requestId);
  if (csp) response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|monitoring|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|pdf|txt|xml|webmanifest)$).*)",
  ],
};
