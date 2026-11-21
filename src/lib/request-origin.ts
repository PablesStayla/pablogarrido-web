const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i;

/**
 * Mismo origen real para peticiones del navegador.
 *
 * `request.nextUrl.origin` refleja la dirección de bind en desarrollo: con
 * `next dev -H 0.0.0.0` vale `http://0.0.0.0:3000` aunque el navegador entre
 * por `localhost`, `127.0.0.1` o un proxy inverso HTTPS (Vercel, Cloud Run).
 * Compara contra X-Forwarded-Host / Host normalizando puertos por defecto y
 * valida X-Forwarded-Proto o la cabecera Fetch Metadata controlada por el navegador.
 */
export function isSameOrigin(request: {
  headers: Headers;
  nextUrl: { origin: string; protocol: string };
}): boolean {
  const parsed = parseOrigin(request.headers.get("origin"));
  const fetchSite = fetchSiteHeader(request.headers);
  if (!parsed || isCrossSiteFetch(fetchSite)) return false;
  const host = resolvedHost(request.headers);
  if (!host) return parsed.origin === request.nextUrl.origin;
  return matchesTargetHostAndProtocol(parsed, host, fetchSite, request);
}

function isCrossSiteFetch(fetchSite: string | null): boolean {
  return fetchSite !== null && fetchSite !== "same-origin";
}

function matchesTargetHostAndProtocol(
  parsed: URL,
  host: string,
  fetchSite: string | null,
  request: { headers: Headers; nextUrl: { protocol: string } },
): boolean {
  if (isProxiedSameOrigin(parsed, host, fetchSite)) return true;
  if (!hostMatches(parsed, host)) return false;
  return protocolMatches(
    parsed.protocol,
    firstHeaderValue(request.headers.get("x-forwarded-proto")),
    request.nextUrl.protocol,
  );
}

function firstHeaderValue(value: string | null): string | null {
  const head = value?.split(",")[0]?.trim();
  return head ? head : null;
}

function parseOrigin(origin: string | null): URL | null {
  if (!origin) return null;
  try {
    return new URL(origin);
  } catch {
    return null;
  }
}

function fetchSiteHeader(headers: Headers): string | null {
  const value = firstHeaderValue(headers.get("sec-fetch-site"));
  return value ? value.toLowerCase() : null;
}

function resolvedHost(headers: Headers): string | null {
  return (
    firstHeaderValue(headers.get("x-forwarded-host")) ??
    firstHeaderValue(headers.get("x-original-host")) ??
    firstHeaderValue(headers.get("host"))
  );
}

function normalizeHost(host: string, protocol: string): string {
  const lower = host.toLowerCase();
  if (protocol === "https:" && lower.endsWith(":443")) return lower.slice(0, -4);
  if (protocol === "http:" && lower.endsWith(":80")) return lower.slice(0, -3);
  return lower;
}

function hostMatches(parsed: URL, host: string): boolean {
  return normalizeHost(parsed.host, parsed.protocol) === normalizeHost(host, parsed.protocol);
}

function isProxiedSameOrigin(parsed: URL, host: string, fetchSite: string | null): boolean {
  return fetchSite === "same-origin" && parsed.protocol === "https:" && LOOPBACK_HOST.test(host);
}

function protocolMatches(
  originProtocol: string,
  forwardedProto: string | null,
  nextUrlProtocol: string,
): boolean {
  const target = forwardedProto ? `${forwardedProto.toLowerCase()}:` : nextUrlProtocol;
  if (originProtocol === target) return true;
  // Proxy con terminación TLS que reenvía por HTTP interno (nunca permite downgrade http → https).
  return target === "http:" && originProtocol === "https:";
}
