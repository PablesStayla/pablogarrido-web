import { type NextRequest, NextResponse } from "next/server";
import { buildCsp, generateNonce } from "@/lib/csp";

/**
 * Proxy de Next.js 16 para la web pública: emite una Content-Security-Policy
 * estricta y por petición, con nonce. El nonce viaja en `x-nonce` (header de
 * request) para que los layouts/páginas lo adjunten a sus scripts inline
 * (JSON-LD, script anti-parpadeo) y en la respuesta para el navegador.
 * Los scripts propios de Next reciben el nonce automáticamente desde la CSP.
 *
 * Solo producción: en desarrollo, HMR/Turbopack necesita evaluar código y la
 * CSP estricta rompería el ciclo de edición. El sitio estático (assets de
 * /_next y archivos públicos) queda fuera del matcher.
 */
export default function proxy(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") {
    return NextResponse.next();
  }

  const nonce = generateNonce();
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|monitoring|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|pdf|txt|xml|webmanifest)$).*)",
  ],
};
