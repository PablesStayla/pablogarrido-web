import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import * as t from "@/db/schema";
import type { MpPayment } from "@/lib/mercadopago";
import {
  isPurchaseStatus,
  nextPurchaseStatus,
  type PurchaseStatus,
  purchaseStatusFromPayment,
} from "@/lib/purchases";

/**
 * Aplica un pago de Mercado Pago a su compra. Compartido por el webhook y por
 * el reintento manual del panel; siempre deja un `payment_event`.
 */

export type ProcessResult = {
  ok: boolean;
  status?: string;
  error?: string;
  /** Un fallo transitorio (BD) merece que la pasarela reintente el webhook. */
  retryable?: boolean;
};

type ProcessInput = {
  db: Db;
  payment: MpPayment;
  topic: string;
  payload: unknown;
  signatureValid?: boolean;
};

type PurchaseRow = typeof t.purchases.$inferSelect;

async function recordEvent(
  db: Db,
  values: {
    mpPaymentId: string | null;
    topic: string;
    payload: unknown;
    signatureValid: boolean;
    processed: boolean;
    error: string | null;
  },
): Promise<void> {
  try {
    await db.insert(t.paymentEvents).values(values);
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        msg: "pago: no se pudo registrar payment_event",
        err: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}

function validatePayment(payment: MpPayment, purchase: PurchaseRow): string | null {
  const amount = Math.round(Number(payment.transaction_amount));
  if (payment.currency_id !== "CLP" || amount !== purchase.amountClp) {
    return "monto o moneda no coinciden con la compra";
  }
  return null;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

type ApplyStatusInput = {
  db: Db;
  purchase: PurchaseRow;
  paymentId: string | null;
  next: PurchaseRow["status"];
  attachPayment: boolean;
};

async function applyStatus({
  db,
  purchase,
  paymentId,
  next,
  attachPayment,
}: ApplyStatusInput): Promise<string | null> {
  const needsUpdate = next !== purchase.status || attachPayment;
  if (!needsUpdate) return null;
  try {
    await db
      .update(t.purchases)
      .set({
        status: next,
        mpPaymentId: attachPayment ? paymentId : purchase.mpPaymentId,
        updatedAt: new Date(),
      })
      .where(eq(t.purchases.id, purchase.id));
    return null;
  } catch (error) {
    return `no se pudo actualizar la compra: ${errorText(error)}`;
  }
}

type ResolvedPurchase =
  | { ok: true; purchase: PurchaseRow; next: PurchaseRow["status"]; attachPayment: boolean }
  | { ok: false; error: string };

async function resolvePurchaseTransition(
  db: Db,
  payment: MpPayment,
  paymentId: string | null,
): Promise<ResolvedPurchase> {
  const purchaseId = Number(payment.external_reference);
  if (!Number.isSafeInteger(purchaseId) || purchaseId <= 0) {
    return { ok: false, error: "external_reference inválida" };
  }
  const [purchase] = await db
    .select()
    .from(t.purchases)
    .where(eq(t.purchases.id, purchaseId))
    .limit(1);
  if (!purchase) return { ok: false, error: "compra no encontrada" };
  return evaluateTransition(purchase, payment, paymentId);
}

function validatePurchaseEligibility(purchase: PurchaseRow, payment: MpPayment): string | null {
  if (!isPurchaseStatus(purchase.status)) {
    return `estado interno inválido: ${purchase.status}`;
  }
  return validatePayment(payment, purchase);
}

function shouldAttachPayment(
  paymentId: string | null,
  next: PurchaseRow["status"],
  currentPaymentId: string | null,
): boolean {
  if (paymentId === null) return false;
  return next === "approved" || !currentPaymentId;
}

function evaluateTransition(
  purchase: PurchaseRow,
  payment: MpPayment,
  paymentId: string | null,
): ResolvedPurchase {
  const eligibilityError = validatePurchaseEligibility(purchase, payment);
  if (eligibilityError) return { ok: false, error: eligibilityError };

  const incoming = purchaseStatusFromPayment(payment.status);
  if (!incoming) return { ok: false, error: `estado de pago desconocido: ${payment.status}` };

  const currentStatus = purchase.status as PurchaseStatus;
  const next = nextPurchaseStatus(currentStatus, incoming);
  const attachPayment = shouldAttachPayment(paymentId, next, purchase.mpPaymentId);
  return { ok: true, purchase, next, attachPayment };
}

export async function processMpPayment({
  db,
  payment,
  topic,
  payload,
  signatureValid = true,
}: ProcessInput): Promise<ProcessResult> {
  const paymentId = payment.id === undefined ? null : String(payment.id);
  const base = { mpPaymentId: paymentId, topic, payload, signatureValid };

  const fail = async (error: string, retryable?: boolean): Promise<ProcessResult> => {
    await recordEvent(db, { ...base, processed: false, error });
    return retryable ? { ok: false, error, retryable } : { ok: false, error };
  };

  const resolved = await resolvePurchaseTransition(db, payment, paymentId);
  if (!resolved.ok) return fail(resolved.error);

  const updateError = await applyStatus({
    db,
    purchase: resolved.purchase,
    paymentId,
    next: resolved.next,
    attachPayment: resolved.attachPayment,
  });
  if (updateError) return fail(updateError, true);

  await recordEvent(db, { ...base, processed: true, error: null });
  return { ok: true, status: resolved.next };
}
