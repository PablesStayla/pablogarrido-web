import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { buildCsp, generateNonce } from "@/lib/csp";

/**
 * Proxy de Next.js 16 (antes middleware): primera barrera de todas las rutas
 * de /admin. Verifica la firma del JWT (runtime Edge, sin acceso a la BD).
 *
 * /admin/login se deja pasar siempre: la página decide si hay una sesión
 * vigente (epoch contra la base) y redirige al panel, o si corresponde mostrar
 * el formulario. Si el proxy rebotara aquí una sesión revocada, el usuario
 * quedaría en un bucle /admin ⇄ /admin/login sin poder volver a entrar.
 */
/** Respuesta "continuar" con nonce CSP por petición (solo producción). */
function nextResponse(request: NextRequest) {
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

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return nextResponse(request);

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return nextResponse(request);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
