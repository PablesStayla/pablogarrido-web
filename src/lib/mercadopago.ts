import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cliente mínimo de Mercado Pago (Checkout Pro) por REST. Sin SDK: solo las
 * tres llamadas que usa el flujo (preferencia, pago y búsqueda por referencia)
 * y la verificación de firma del webhook.
 *
 * `MP_API_BASE` permite apuntar a un simulador en pruebas; por defecto usa la
 * API real. Las credenciales nunca se envían al navegador.
 */

const DEFAULT_API_BASE = "https://api.mercadopago.com";
const SIGNATURE_TOLERANCE_SECONDS = 300;

export type FetchLike = typeof fetch;

export type MpPreferenceItem = {
  id: string;
  title: string;
  quantity: number;
  unit_price: number;
  currency_id: "CLP";
};

export type MpPreferenceInput = {
  items: MpPreferenceItem[];
  payer: { name: string; email: string };
  external_reference: string;
  notification_url: string;
  back_urls: { success: string; pending: string; failure: string };
  auto_return: "approved";
  statement_descriptor?: string;
};

export type MpPreference = { id: string; init_point: string };

export type MpPayment = {
  id: number | string;
  status: string;
  status_detail?: string;
  external_reference?: string;
  transaction_amount?: number;
  currency_id?: string;
  date_created?: string;
};

export function mpAccessToken(): string | null {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  return token ? token : null;
}

export function mpConfigured(): boolean {
  return mpAccessToken() !== null;
}

/**
 * La API devuelve `init_point` y `sandbox_init_point` con cualquier credencial,
 * así que el modo no se puede inferir de la respuesta: se declara por entorno.
 */
export function mpSandbox(): boolean {
  const value = process.env.MP_SANDBOX?.trim().toLowerCase();
  return value === "1" || value === "true";
}

function apiBase(): string {
  return (process.env.MP_API_BASE?.trim() || DEFAULT_API_BASE).replace(/\/+$/, "");
}

async function mpFetch(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
  fetchImpl: FetchLike,
): Promise<Response> {
  const token = mpAccessToken();
  if (!token) throw new Error("MP_ACCESS_TOKEN no configurado");
  return fetchImpl(`${apiBase()}${path}`, {
    method: init.method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

type MpPreferenceResponse = {
  id?: string;
  init_point?: string;
  sandbox_init_point?: string;
};

/** El modo (sandbox o real) se declara por entorno; la respuesta trae ambos enlaces. */
function toPreference(data: MpPreferenceResponse): MpPreference {
  const initPoint = mpSandbox() ? data.sandbox_init_point : data.init_point;
  if (!data.id || !initPoint) throw new Error("Mercado Pago devolvió una preferencia incompleta");
  return { id: data.id, init_point: initPoint };
}

export async function createMpPreference(
  input: MpPreferenceInput,
  fetchImpl: FetchLike = fetch,
): Promise<MpPreference> {
  const response = await mpFetch(
    "/checkout/preferences",
    { method: "POST", body: input },
    fetchImpl,
  );
  if (!response.ok) throw new Error(`Mercado Pago respondió ${response.status}`);
  return toPreference((await response.json()) as MpPreferenceResponse);
}

export async function getMpPayment(
  paymentId: string,
  fetchImpl: FetchLike = fetch,
): Promise<MpPayment | null> {
  const response = await mpFetch(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    { method: "GET" },
    fetchImpl,
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Mercado Pago respondió ${response.status}`);
  return (await response.json()) as MpPayment;
}

/** Último pago asociado a una compra; sirve para reintentar la confirmación. */
export async function searchMpPaymentByReference(
  externalReference: string,
  fetchImpl: FetchLike = fetch,
): Promise<MpPayment | null> {
  const query = new URLSearchParams({
    external_reference: externalReference,
    sort: "date_created",
    criteria: "desc",
    limit: "1",
  });
  const response = await mpFetch(
    `/v1/payments/search?${query.toString()}`,
    { method: "GET" },
    fetchImpl,
  );
  if (!response.ok) throw new Error(`Mercado Pago respondió ${response.status}`);
  const data = (await response.json()) as { results?: MpPayment[] };
  return data.results?.[0] ?? null;
}

export function buildSignatureManifest(
  dataId: string,
  requestId: string,
  timestamp: string,
): string {
  return `id:${dataId.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
}

/** Una parte `clave=valor` de la cabecera; conserva los `=` del valor. */
function parseHeaderPart(chunk: string): [string, string] | null {
  const [rawKey = "", ...rest] = chunk.split("=");
  const key = rawKey.trim();
  const value = rest.join("=").trim();
  return key && value ? [key, value] : null;
}

function parseSignatureHeader(header: string | null): { ts: string; v1: string } | null {
  if (!header) return null;
  const parts = new Map(
    header.split(",").flatMap((chunk) => {
      const part = parseHeaderPart(chunk);
      return part ? [part] : [];
    }),
  );
  const ts = parts.get("ts");
  const v1 = parts.get("v1");
  return ts && v1 ? { ts, v1 } : null;
}

type WebhookSignatureInput = {
  signature: string | null;
  requestId: string | null;
  dataId: string | null;
  secret: string | null;
  now?: number;
};

type SignatureFields = { secret: string; requestId: string; dataId: string };

function requiredFields({ secret, requestId, dataId }: WebhookSignatureInput) {
  return secret && requestId && dataId ? ({ secret, requestId, dataId } as SignatureFields) : null;
}

/** Ventana anti-replay: |ahora − ts| ≤ 5 minutos. */
function isFresh(ts: string, now: number): boolean {
  const timestamp = Number(ts);
  return (
    Number.isFinite(timestamp) && Math.abs(now / 1000 - timestamp) <= SIGNATURE_TOLERANCE_SECONDS
  );
}

/** Comparación en tiempo constante; longitudes distintas nunca coinciden. */
function safeEqualHex(given: string, expected: string): boolean {
  return (
    given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  );
}

/**
 * Verifica `x-signature` según Mercado Pago: HMAC-SHA256 del manifiesto
 * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` con el secreto del panel,
 * comparación en tiempo constante y ventana anti-replay de 5 minutos.
 */
export function verifyWebhookSignature(input: WebhookSignatureInput): boolean {
  const fields = requiredFields(input);
  const parsed = parseSignatureHeader(input.signature);
  if (!fields || !parsed || !isFresh(parsed.ts, input.now ?? Date.now())) return false;
  const expected = createHmac("sha256", fields.secret)
    .update(buildSignatureManifest(fields.dataId, fields.requestId, parsed.ts))
    .digest("hex");
  return safeEqualHex(parsed.v1.toLowerCase(), expected);
}
