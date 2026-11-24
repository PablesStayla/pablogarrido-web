import type { NextRequest } from "next/server";
import { handleMonitoringPost } from "@/lib/sentry-tunnel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Túnel seguro same-origin para sobres (envelopes) de Sentry en la app web.
 * Permite reportar errores desde el navegador sin abrir `connect-src` en CSP.
 */
export async function POST(request: NextRequest): Promise<Response> {
  return handleMonitoringPost(request, {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  });
}
