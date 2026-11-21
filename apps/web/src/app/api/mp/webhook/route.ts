import { z } from "zod";
import { getDb } from "@/db";
import type { MpPayment } from "@/lib/mercadopago";
import { getMpPayment, verifyWebhookSignature } from "@/lib/mercadopago";
import { type ProcessResult, processMpPayment } from "@/lib/purchases-process";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook de Mercado Pago. La firma `x-signature` se verifica con
 * `MP_WEBHOOK_SECRET`; el cuerpo solo aporta el id del pago, que después se
 * consulta a la API (nunca se confía en el estado que llega por notificación).
 */
const notificationSchema = z.object({
  type: z.string().optional(),
  action: z.string().optional(),
  data: z.object({ id: z.union([z.string(), z.number()]) }).optional(),
});

type Notificacion = z.infer<typeof notificationSchema>;
/** O el dato del paso, o la respuesta que corta el flujo. */
type Paso<T> = { ok: true; data: T } | { ok: false; response: Response };
type Autorizado = { notificacion: Notificacion; payload: unknown };
type PagoResuelto = { pago: MpPayment; topic: string };

const IGNORADO: Paso<null> = { ok: true, data: null };

function json(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function logError(message: string, error: unknown): void {
  console.error(
    JSON.stringify({
      level: "error",
      msg: message,
      err: error instanceof Error ? error.message : String(error),
    }),
  );
}

function secretOf(): string | null {
  return process.env.MP_WEBHOOK_SECRET?.trim() || null;
}

async function leerCuerpo(request: Request): Promise<Paso<unknown>> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false, response: json(400, { error: "invalid_body" }) };
  }
}

function validarNotificacion(payload: unknown): Paso<Notificacion> {
  const parsed = notificationSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, response: json(400, { error: "invalid_body" }) };
  return { ok: true, data: parsed.data };
}

function idDeDatos({ data }: Notificacion): string | null {
  return data?.id === undefined ? null : String(data.id);
}

function firmaValida(request: Request, dataId: string | null, secret: string): boolean {
  return verifyWebhookSignature({
    signature: request.headers.get("x-signature"),
    requestId: request.headers.get("x-request-id"),
    dataId,
    secret,
  });
}

async function autorizar(request: Request, secret: string): Promise<Paso<Autorizado>> {
  const cuerpo = await leerCuerpo(request);
  if (!cuerpo.ok) return cuerpo;
  const notificacion = validarNotificacion(cuerpo.data);
  if (!notificacion.ok) return notificacion;
  if (!firmaValida(request, idDeDatos(notificacion.data), secret)) {
    return { ok: false, response: json(401, { error: "invalid_signature" }) };
  }
  return { ok: true, data: { notificacion: notificacion.data, payload: cuerpo.data } };
}

async function buscarPago(dataId: string): Promise<Paso<MpPayment | null>> {
  try {
    return { ok: true, data: await getMpPayment(dataId) };
  } catch (error) {
    logError("webhook: no se pudo consultar el pago", error);
    return { ok: false, response: json(503, { error: "payment_lookup_failed" }) };
  }
}

async function pagoDe(notificacion: Notificacion): Promise<Paso<PagoResuelto | null>> {
  const dataId = idDeDatos(notificacion);
  if (notificacion.type !== "payment" || !dataId) return IGNORADO;
  const pago = await buscarPago(dataId);
  if (!pago.ok) return pago;
  return { ok: true, data: pago.data ? { pago: pago.data, topic: notificacion.type } : null };
}

async function procesar(
  pago: MpPayment,
  topic: string,
  payload: unknown,
): Promise<ProcessResult | null> {
  try {
    return await processMpPayment({ db: await getDb(), payment: pago, topic, payload });
  } catch (error) {
    logError("webhook: no se pudo procesar el pago", error);
    return null;
  }
}

function respuestaProceso(result: ProcessResult): Response {
  if (!result.ok && result.retryable) return json(503, { error: "retry_later" });
  return json(200, { ok: result.ok, status: result.status ?? null });
}

async function cobrar(pago: MpPayment, topic: string, payload: unknown): Promise<Response> {
  const resultado = await procesar(pago, topic, payload);
  return resultado ? respuestaProceso(resultado) : json(503, { error: "processing_failed" });
}

async function atender(request: Request, secret: string): Promise<Response> {
  const autorizado = await autorizar(request, secret);
  if (!autorizado.ok) return autorizado.response;
  const pago = await pagoDe(autorizado.data.notificacion);
  if (!pago.ok) return pago.response;
  if (!pago.data) return json(200, { ignored: true });
  return cobrar(pago.data.pago, pago.data.topic, autorizado.data.payload);
}

export async function POST(request: Request): Promise<Response> {
  const secret = secretOf();
  if (!secret) return json(503, { error: "webhook_disabled" });
  return atender(request, secret);
}
