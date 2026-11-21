import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import * as t from "@/db/schema";
import type { MpPayment } from "@/lib/mercadopago";
import { isPurchaseStatus, nextPurchaseStatus, purchaseStatusFromPayment } from "@/lib/purchases";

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

async function applyStatus(
  db: Db,
  purchase: PurchaseRow,
  paymentId: string | null,
  next: PurchaseRow["status"],
  attachPayment: boolean,
): Promise<string | null> {
  if (next === purchase.status && !attachPayment) return null;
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
    return `no se pudo actualizar la compra: ${error instanceof Error ? error.message : String(error)}`;
  }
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

  const fail = async (error: string): Promise<ProcessResult> => {
    await recordEvent(db, { ...base, processed: false, error });
    return { ok: false, error };
  };

  const purchaseId = Number(payment.external_reference);
  if (!Number.isSafeInteger(purchaseId) || purchaseId <= 0) {
    return fail("external_reference inválida");
  }

  const [purchase] = await db
    .select()
    .from(t.purchases)
    .where(eq(t.purchases.id, purchaseId))
    .limit(1);
  if (!purchase) return fail("compra no encontrada");
  if (!isPurchaseStatus(purchase.status))
    return fail(`estado interno inválido: ${purchase.status}`);

  const invalid = validatePayment(payment, purchase);
  if (invalid) return fail(invalid);

  const incoming = purchaseStatusFromPayment(payment.status);
  if (!incoming) return fail(`estado de pago desconocido: ${payment.status}`);

  const next = nextPurchaseStatus(purchase.status, incoming);
  const attachPayment = paymentId !== null && (next === "approved" || !purchase.mpPaymentId);

  const updateError = await applyStatus(db, purchase, paymentId, next, attachPayment);
  if (updateError) return { ...(await fail(updateError)), retryable: true };

  await recordEvent(db, { ...base, processed: true, error: null });
  return { ok: true, status: next };
}
