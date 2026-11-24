/**
 * Configuración compartida, validación de DSN, verificación de sobres (envelopes)
 * y saneamiento de PII para Sentry en la aplicación web.
 *
 * Módulo libre de dependencias de `@sentry/nextjs` para preservar el aislamiento
 * web/admin y permitir pruebas unitarias rápidas en Node.
 */

export const SENTRY_TUNNEL_PATH = "/monitoring";
export const MAX_SENTRY_ENVELOPE_BYTES = 512 * 1024;
export const SENTRY_UPSTREAM_TIMEOUT_MS = 5000;

const MAX_ENVELOPE_HEADER_BYTES = 8 * 1024;
const PUBLIC_KEY_PATTERN = /^[a-zA-Z0-9]+$/;
const PROJECT_ID_PATTERN = /^\d+$/;
const HOSTNAME_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const IPV4_PATTERN = /^\d+(?:\.\d+){3}$/;
const BLOCKED_HOST_SUFFIXES = [".local", ".internal", ".localhost"];

export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [] as never[],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  genAI: { inputs: false, outputs: false },
};

export interface ParsedSentryDsn {
  raw: string;
  publicKey: string;
  host: string;
  projectId: string;
  envelopeUrl: string;
}

export type EnvelopeValidationResult =
  | { ok: true; envelopeUrl: string }
  | { ok: false; status: 400 | 413; reason: string };

export interface ScrubbableSentryEvent {
  request?: {
    url?: string;
    headers?: unknown;
    cookies?: unknown;
    data?: unknown;
  };
  user?: unknown;
}

function tryParseUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function hasBlockedSuffix(hostname: string): boolean {
  return BLOCKED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix));
}

/** Valida que el host del DSN sea un dominio público válido (bloquea localhost/IPs/internos). */
export function isSafeSentryHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (!HOSTNAME_PATTERN.test(lower)) return false;
  if (IPV4_PATTERN.test(lower)) return false;
  return !hasBlockedSuffix(lower);
}

function hasValidDsnEnvelopeParts(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  if (url.password || url.search || url.hash) return false;
  return PUBLIC_KEY_PATTERN.test(url.username);
}

function extractProjectPath(pathname: string): { prefix: string; projectId: string } | null {
  const segments = pathname.split("/").filter(Boolean);
  const projectId = segments.pop();
  if (!projectId || !PROJECT_ID_PATTERN.test(projectId)) return null;
  const prefix = segments.length > 0 ? `/${segments.join("/")}` : "";
  return { prefix, projectId };
}

function parseValidDsnUrl(trimmed: string): URL | null {
  const url = tryParseUrl(trimmed);
  if (!url || !hasValidDsnEnvelopeParts(url)) return null;
  return isSafeSentryHost(url.hostname) ? url : null;
}

/** Parsea y valida un DSN de Sentry; devuelve `null` si está vacío o mal formado. */
export function parseSentryDsn(rawDsn: string | undefined): ParsedSentryDsn | null {
  const trimmed = rawDsn?.trim();
  if (!trimmed) return null;
  const url = parseValidDsnUrl(trimmed);
  if (!url) return null;
  const project = extractProjectPath(url.pathname);
  if (!project) return null;
  const host = url.host.toLowerCase();
  return {
    raw: trimmed,
    publicKey: url.username,
    host,
    projectId: project.projectId,
    envelopeUrl: `https://${host}${project.prefix}/api/${project.projectId}/envelope/`,
  };
}

/** Devuelve el DSN normalizado solo si supera la validación estricta. */
export function resolveSentryDsn(rawDsn: string | undefined): string | undefined {
  return parseSentryDsn(rawDsn)?.raw;
}

function extractHeaderLine(rawBody: Uint8Array): string | null {
  const limit = Math.min(rawBody.byteLength, MAX_ENVELOPE_HEADER_BYTES);
  let newlineIndex = -1;
  for (let i = 0; i < limit; i++) {
    if (rawBody[i] === 0x0a) {
      newlineIndex = i;
      break;
    }
  }
  const end = newlineIndex === -1 ? limit : newlineIndex;
  if (end === 0) return null;
  return new TextDecoder("utf-8", { fatal: false }).decode(rawBody.subarray(0, end));
}

function parseHeaderDsn(headerLine: string): ParsedSentryDsn | null {
  try {
    const parsed: unknown = JSON.parse(headerLine);
    if (!parsed || typeof parsed !== "object") return null;
    const dsn = (parsed as { dsn?: unknown }).dsn;
    return typeof dsn === "string" ? parseSentryDsn(dsn) : null;
  } catch {
    return null;
  }
}

function matchesExpectedDsn(candidate: ParsedSentryDsn, expected: ParsedSentryDsn): boolean {
  return (
    candidate.host === expected.host &&
    candidate.projectId === expected.projectId &&
    candidate.publicKey === expected.publicKey
  );
}

function checkEnvelopeSize(byteLength: number, maxBytes: number): EnvelopeValidationResult | null {
  if (byteLength === 0) return { ok: false, status: 400, reason: "empty_body" };
  if (byteLength > maxBytes) return { ok: false, status: 413, reason: "payload_too_large" };
  return null;
}

function verifyEnvelopeHeader(
  rawBody: Uint8Array,
  expectedDsn: ParsedSentryDsn,
): EnvelopeValidationResult {
  const headerLine = extractHeaderLine(rawBody);
  if (!headerLine) return { ok: false, status: 400, reason: "missing_header" };
  const envelopeDsn = parseHeaderDsn(headerLine);
  if (!envelopeDsn || !matchesExpectedDsn(envelopeDsn, expectedDsn)) {
    return { ok: false, status: 400, reason: "dsn_mismatch" };
  }
  return { ok: true, envelopeUrl: expectedDsn.envelopeUrl };
}

/**
 * Valida un sobre (envelope) de Sentry antes de reenviarlo por el túnel seguro.
 * Bloquea SSRF exigiendo coincidencia exacta de host, proyecto y clave pública
 * contra el DSN configurado en el servidor.
 */
export function validateSentryEnvelope(
  rawBody: Uint8Array,
  expectedDsn: ParsedSentryDsn,
  maxBytes = MAX_SENTRY_ENVELOPE_BYTES,
): EnvelopeValidationResult {
  const sizeError = checkEnvelopeSize(rawBody.byteLength, maxBytes);
  if (sizeError) return sizeError;
  return verifyEnvelopeHeader(rawBody, expectedDsn);
}

function stripUrlQuery(rawUrl: string): string | null {
  const parsed = tryParseUrl(rawUrl.startsWith("http") ? rawUrl : `http://local${rawUrl}`);
  if (!parsed) return null;
  parsed.search = "";
  return rawUrl.startsWith("http") ? parsed.toString() : `${parsed.pathname}${parsed.hash}`;
}

function scrubEventRequest(event: ScrubbableSentryEvent): void {
  const request = event.request;
  if (!request) return;
  if (request.url) {
    const cleanUrl = stripUrlQuery(request.url);
    if (cleanUrl === null) {
      delete event.request;
      return;
    }
    request.url = cleanUrl;
  }
  delete request.headers;
  delete request.cookies;
  delete request.data;
}

/** Recorta querystrings, cabeceras, cookies, cuerpos y usuario antes de enviar a Sentry. */
export function scrubSentryEvent<T extends ScrubbableSentryEvent>(event: T): T {
  scrubEventRequest(event);
  delete event.user;
  return event;
}

function resolveEnvironment(environment?: string): string | undefined {
  if (environment) return environment;
  return process.env.VERCEL_ENV ?? process.env.NODE_ENV;
}

/** Construye opciones base endurecidas para cliente, servidor Node.js y Edge. */
export function buildSentryBaseOptions(params: {
  dsn: string;
  environment?: string;
  isClient?: boolean;
}) {
  return {
    dsn: params.dsn,
    environment: resolveEnvironment(params.environment),
    tracesSampleRate: 0.1,
    dataCollection: SENTRY_DATA_COLLECTION,
    ...(params.isClient ? { tunnel: SENTRY_TUNNEL_PATH } : {}),
    beforeSend: scrubSentryEvent,
  };
}
