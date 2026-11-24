import { describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import type { MpPayment } from "@/lib/mercadopago";
import { processMpPayment } from "./purchases-process";

type MockPurchase = {
  id: number;
  status: string;
  amountClp: number;
  mpPaymentId: string | null;
};

function makeDb(opts: {
  purchase?: MockPurchase | null;
  updateError?: Error;
  insertError?: Error;
}) {
  const insertedEvents: unknown[] = [];
  const updatedSets: unknown[] = [];

  const db = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (opts.purchase ? [opts.purchase] : []),
        }),
      }),
    }),
    update: () => ({
      set: (values: unknown) => ({
        where: async () => {
          if (opts.updateError) throw opts.updateError;
          updatedSets.push(values);
        },
      }),
    }),
    insert: () => ({
      values: async (values: unknown) => {
        if (opts.insertError) throw opts.insertError;
        insertedEvents.push(values);
      },
    }),
  } as unknown as Db;

  return { db, insertedEvents, updatedSets };
}

function makePayment(overrides: Partial<MpPayment> = {}): MpPayment {
  return {
    id: 987654,
    status: "approved",
    external_reference: "12",
    transaction_amount: 45000,
    currency_id: "CLP",
    ...overrides,
  };
}

describe("processMpPayment", () => {
  it("rechaza external_reference inválida y registra payment_event", async () => {
    const { db, insertedEvents } = makeDb({});
    const res = await processMpPayment({
      db,
      payment: makePayment({ external_reference: "abc" }),
      topic: "payment",
      payload: { raw: true },
    });

    expect(res).toEqual({ ok: false, error: "external_reference inválida" });
    expect(insertedEvents).toHaveLength(1);
    expect(insertedEvents[0]).toMatchObject({
      processed: false,
      error: "external_reference inválida",
    });
  });

  it("rechaza compra inexistente, monto distinto o moneda distinta a CLP", async () => {
    const missing = makeDb({ purchase: null });
    expect(
      await processMpPayment({
        db: missing.db,
        payment: makePayment(),
        topic: "payment",
        payload: {},
      }),
    ).toEqual({ ok: false, error: "compra no encontrada" });

    const mismatch = makeDb({
      purchase: { id: 12, status: "pending", amountClp: 50000, mpPaymentId: null },
    });
    expect(
      await processMpPayment({
        db: mismatch.db,
        payment: makePayment({ transaction_amount: 45000 }),
        topic: "payment",
        payload: {},
      }),
    ).toEqual({ ok: false, error: "monto o moneda no coinciden con la compra" });

    const usd = makeDb({
      purchase: { id: 12, status: "pending", amountClp: 45000, mpPaymentId: null },
    });
    expect(
      await processMpPayment({
        db: usd.db,
        payment: makePayment({ currency_id: "USD" }),
        topic: "payment",
        payload: {},
      }),
    ).toEqual({ ok: false, error: "monto o moneda no coinciden con la compra" });
  });

  it("aprueba una compra pendiente y adjunta mpPaymentId", async () => {
    const { db, insertedEvents, updatedSets } = makeDb({
      purchase: { id: 12, status: "pending", amountClp: 45000, mpPaymentId: null },
    });

    const res = await processMpPayment({
      db,
      payment: makePayment({ id: 555, status: "approved" }),
      topic: "payment",
      payload: { id: 555 },
    });

    expect(res).toEqual({ ok: true, status: "approved" });
    expect(updatedSets).toHaveLength(1);
    expect(updatedSets[0]).toMatchObject({ status: "approved", mpPaymentId: "555" });
    expect(insertedEvents[0]).toMatchObject({ processed: true, error: null, mpPaymentId: "555" });
  });

  it("marca retryable cuando falla la actualización en BD y tolera fallo al insertar evento", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { db } = makeDb({
      purchase: { id: 12, status: "pending", amountClp: 45000, mpPaymentId: null },
      updateError: new Error("connection reset"),
      insertError: new Error("event log down"),
    });

    const res = await processMpPayment({
      db,
      payment: makePayment(),
      topic: "payment",
      payload: {},
    });

    expect(res.ok).toBe(false);
    expect(res.retryable).toBe(true);
    expect(res.error).toContain("connection reset");
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("rechaza estados de pago desconocidos o estado interno corrupto", async () => {
    const badInternal = makeDb({
      purchase: { id: 12, status: "corrupto", amountClp: 45000, mpPaymentId: null },
    });
    expect(
      await processMpPayment({
        db: badInternal.db,
        payment: makePayment(),
        topic: "payment",
        payload: {},
      }),
    ).toEqual({ ok: false, error: "estado interno inválido: corrupto" });

    const badExternal = makeDb({
      purchase: { id: 12, status: "pending", amountClp: 45000, mpPaymentId: null },
    });
    expect(
      await processMpPayment({
        db: badExternal.db,
        payment: makePayment({ status: "mystery_state" }),
        topic: "payment",
        payload: {},
      }),
    ).toEqual({ ok: false, error: "estado de pago desconocido: mystery_state" });
  });
});
