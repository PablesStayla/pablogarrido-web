import type { NextRequest } from "next/server";

/**
 * Comprueba que la petición provenga del mismo origen público (directo o
 * detrás de un proxy inverso que reenvía `x-forwarded-host`, `host` o
 * `sec-fetch-site: same-origin` hacia un contenedor local).
 */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  if (origin === request.nextUrl.origin) return true;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    parsedOrigin.protocol.replace(":", "") ||
    "https";
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (forwardedHost && origin === `${forwardedProto}://${forwardedHost}`) {
    return true;
  }

  const hostHeader = request.headers.get("host")?.split(",")[0]?.trim();
  if (hostHeader && parsedOrigin.host === hostHeader) {
    return true;
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  const isLocalUpstream = ["localhost", "127.0.0.1", "0.0.0.0"].includes(request.nextUrl.hostname);
  if (fetchSite === "same-origin" && isLocalUpstream) {
    return parsedOrigin.protocol === "https:" || parsedOrigin.protocol === "http:";
  }

  return false;
}
