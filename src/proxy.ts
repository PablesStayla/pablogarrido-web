import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/**
 * Proxy de Next.js 16 (antes middleware): primera barrera de todas las rutas
 * de /admin. Verifica la firma del JWT (runtime Edge, sin acceso a la BD).
 *
 * /admin/login se deja pasar siempre: la página decide si hay una sesión
 * vigente (epoch contra la base) y redirige al panel, o si corresponde mostrar
 * el formulario. Si el proxy rebotara aquí una sesión revocada, el usuario
 * quedaría en un bucle /admin ⇄ /admin/login sin poder volver a entrar.
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
