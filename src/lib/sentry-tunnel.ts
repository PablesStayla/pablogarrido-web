/**
 * Lógica del túnel seguro same-origin (/monitoring) para reenviar sobres de
 * Sentry desde el navegador sin relajar la CSP (`connect-src 'self'`).
 *
 * Controles perimetrales:
 * 1. Inerte (503) si NEXT_PUBLIC_SENTRY_DSN no está configurado o es inválido.
 * 2. Mismo origen estricto vía `isSameOrigin` (bloquea abuso cross-site).
 * 3. Rechaza codificaciones comprimidas que omitan la inspección de cabecera.
 * 4. Límite duro de tamaño por `Content-Length` y lectura acotada por chunks.
 * 5. Validación SSRF del sobre contra host, projectId y publicKey del DSN.
 * 6. Reenvío limpio sin cabeceras de cliente, con `redirect: "error"` y timeout.
 */

import { isSameOrigin } from "@/lib/request-origin";
import {
  MAX_SENTRY_ENVELOPE_BYTES,
  type ParsedSentryDsn,
  parseSentryDsn,
  SENTRY_UPSTREAM_TIMEOUT_MS,
  validateSentryEnvelope,
} from "@/lib/sentry";

export interface MonitoringRequestLike {
  headers: Headers;
  nextUrl: { origin: string; protocol: string };
  body: ReadableStream<Uint8Array> | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface MonitoringDeps {
  dsn: string | undefined;
  fetchImpl?: typeof fetch;
  maxBytes?: number;
  timeoutMs?: number;
}

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function emptyStatus(status: number): Response {
  return new Response(null, { status, headers: NO_STORE_HEADERS });
}

function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: NO_STORE_HEADERS });
}

function isUnsupportedEncoding(headers: Headers): boolean {
  const encoding = headers.get("content-encoding")?.trim().toLowerCase();
  return Boolean(encoding && encoding !== "identity");
}

function exceedsContentLength(headers: Headers, maxBytes: number): boolean {
  const raw = headers.get("content-length");
  if (!raw) return false;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > maxBytes;
}

function concatChunks(chunks: Uint8Array[], total: number): Uint8Array {
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function readStreamBounded(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return concatChunks(chunks, total);
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

async function readBodyBounded(
  request: MonitoringRequestLike,
  maxBytes: number,
): Promise<Uint8Array | null> {
  if (request.body) return readStreamBounded(request.body, maxBytes);
  const buffer = new Uint8Array(await request.arrayBuffer());
  return buffer.byteLength > maxBytes ? null : buffer;
}

function perimeterRejection(
  request: MonitoringRequestLike,
  expectedDsn: ParsedSentryDsn | null,
  maxBytes: number,
): Response | null {
  if (!expectedDsn) return jsonError(503, "Sentry no configurado");
  if (!isSameOrigin(request)) return emptyStatus(403);
  if (isUnsupportedEncoding(request.headers)) return emptyStatus(400);
  if (exceedsContentLength(request.headers, maxBytes)) return emptyStatus(413);
  return null;
}

const FORWARDED_RATE_LIMIT_HEADERS = ["retry-after", "x-sentry-rate-limits"] as const;

function buildUpstreamResponseHeaders(upstream: Response): Headers {
  const headers = new Headers(NO_STORE_HEADERS);
  for (const name of FORWARDED_RATE_LIMIT_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

function mapUpstreamResponse(upstream: Response): Response {
  const headers = buildUpstreamResponseHeaders(upstream);
  if (upstream.ok) return new Response(null, { status: 204, headers });
  if (upstream.status === 429) return new Response(null, { status: 429, headers });
  return emptyStatus(502);
}

async function forwardEnvelope(
  envelopeUrl: string,
  body: Uint8Array,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<Response> {
  try {
    const payload = new Uint8Array(body);
    const upstream = await fetchImpl(envelopeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: payload,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return mapUpstreamResponse(upstream);
  } catch (error) {
    console.warn(
      "[sentry-tunnel] error reenviando sobre:",
      error instanceof Error ? error.name : "error",
    );
    return emptyStatus(502);
  }
}

interface ResolvedTunnelConfig {
  maxBytes: number;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}

function resolveTunnelConfig(deps: MonitoringDeps): ResolvedTunnelConfig {
  return {
    maxBytes: deps.maxBytes ?? MAX_SENTRY_ENVELOPE_BYTES,
    timeoutMs: deps.timeoutMs ?? SENTRY_UPSTREAM_TIMEOUT_MS,
    fetchImpl: deps.fetchImpl ?? fetch,
  };
}

async function processValidEnvelope(
  request: MonitoringRequestLike,
  expectedDsn: ParsedSentryDsn,
  config: ResolvedTunnelConfig,
): Promise<Response> {
  const rawBody = await readBodyBounded(request, config.maxBytes);
  if (!rawBody) return emptyStatus(413);
  const validation = validateSentryEnvelope(rawBody, expectedDsn, config.maxBytes);
  if (!validation.ok) return emptyStatus(validation.status);
  return forwardEnvelope(validation.envelopeUrl, rawBody, config.fetchImpl, config.timeoutMs);
}

/** Procesa una petición POST al túnel `/monitoring` con validación estricta. */
export async function handleMonitoringPost(
  request: MonitoringRequestLike,
  deps: MonitoringDeps,
): Promise<Response> {
  const config = resolveTunnelConfig(deps);
  const expectedDsn = parseSentryDsn(deps.dsn);
  const rejected = perimeterRejection(request, expectedDsn, config.maxBytes);
  if (rejected) return rejected;
  if (!expectedDsn) return emptyStatus(503);
  return processValidEnvelope(request, expectedDsn, config);
}
