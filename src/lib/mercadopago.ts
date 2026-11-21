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
  const data = (await response.json()) as {
    id?: string;
    init_point?: string;
    sandbox_init_point?: string;
  };
  const initPoint = mpSandbox() ? data.sandbox_init_point : data.init_point;
  if (!data.id || !initPoint) throw new Error("Mercado Pago devolvió una preferencia incompleta");
  return { id: data.id, init_point: initPoint };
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

function parseSignatureHeader(header: string | null): { ts: string; v1: string } | null {
  if (!header) return null;
  const parts = new Map<string, string>();
  for (const chunk of header.split(",")) {
    const [rawKey, ...rest] = chunk.split("=");
    const key = rawKey?.trim();
    const value = rest.join("=").trim();
    if (key && value) parts.set(key, value);
  }
  const ts = parts.get("ts");
  const v1 = parts.get("v1");
  return ts && v1 ? { ts, v1 } : null;
}

/**
 * Verifica `x-signature` según Mercado Pago: HMAC-SHA256 del manifiesto
 * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` con el secreto del panel,
 * comparación en tiempo constante y ventana anti-replay de 5 minutos.
 */
export function verifyWebhookSignature({
  signature,
  requestId,
  dataId,
  secret,
  now = Date.now(),
}: {
  signature: string | null;
  requestId: string | null;
  dataId: string | null;
  secret: string | null;
  now?: number;
}): boolean {
  if (!secret || !requestId || !dataId) return false;
  const parsed = parseSignatureHeader(signature);
  if (!parsed) return false;

  const timestamp = Number(parsed.ts);
  if (!Number.isFinite(timestamp)) return false;
  const ageSeconds = Math.abs(now / 1000 - timestamp);
  if (ageSeconds > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", secret)
    .update(buildSignatureManifest(dataId, requestId, parsed.ts))
    .digest("hex");
  const given = parsed.v1.toLowerCase();
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
