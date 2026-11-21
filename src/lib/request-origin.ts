/**
 * Mismo origen real para peticiones del navegador.
 *
 * `request.nextUrl.origin` refleja la dirección de bind en desarrollo: con
 * `next dev -H 0.0.0.0` vale `http://0.0.0.0:3000` aunque el navegador entre
 * por `localhost` o `127.0.0.1`, y toda petición same-origin acababa en 403.
 * Se compara contra el Host real (o X-Forwarded-Host detrás de Vercel) y se
 * exige que el protocolo coincida con X-Forwarded-Proto cuando existe.
 */
export function isSameOrigin(request: {
  headers: Headers;
  nextUrl: { origin: string; protocol: string };
}): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const host =
    firstHeaderValue(request.headers.get("x-forwarded-host")) ??
    firstHeaderValue(request.headers.get("host"));
  if (!host) return origin === request.nextUrl.origin;
  if (parsed.host.toLowerCase() !== host.toLowerCase()) return false;
  const forwardedProto = firstHeaderValue(request.headers.get("x-forwarded-proto"));
  const protocol = forwardedProto ? `${forwardedProto.toLowerCase()}:` : request.nextUrl.protocol;
  return parsed.protocol === protocol;
}

function firstHeaderValue(value: string | null): string | null {
  const head = value?.split(",")[0]?.trim();
  return head ? head : null;
}
