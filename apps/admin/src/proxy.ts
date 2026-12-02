import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { buildCsp, generateNonce } from "@/lib/csp";
import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/request-id";

/**
 * Proxy de Next.js 16 (antes middleware): primera barrera de todas las rutas
 * de /admin. Verifica la firma del JWT (runtime Edge, sin acceso a la BD).
 *
 * /admin/login se deja pasar siempre: la página decide si hay una sesión
 * vigente (epoch contra la base) y redirige al panel, o si corresponde mostrar
 * el formulario. Si el proxy rebotara aquí una sesión revocada, el usuario
 * quedaría en un bucle /admin ⇄ /admin/login sin poder volver a entrar.
 */
/** Respuesta "continuar" con id de petición y, en producción, nonce CSP por petición. */
function nextResponse(request: NextRequest, requestId: string) {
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

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));
  if (pathname === "/admin/login") return nextResponse(request, requestId);

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    const redirect = NextResponse.redirect(loginUrl);
    redirect.headers.set(REQUEST_ID_HEADER, requestId);
    return redirect;
  }

  return nextResponse(request, requestId);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
