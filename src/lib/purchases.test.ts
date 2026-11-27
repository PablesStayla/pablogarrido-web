import { describe, expect, it } from "vitest";
import {
  isPurchaseStatus,
  nextPurchaseStatus,
  PURCHASE_STATUSES,
  type PurchaseStatus,
  purchaseStatusFromPayment,
} from "@/lib/purchases";

describe("estados de compra", () => {
  it("mapea los estados de Mercado Pago", () => {
    expect(purchaseStatusFromPayment("approved")).toBe("approved");
    expect(purchaseStatusFromPayment("rejected")).toBe("rejected");
    expect(purchaseStatusFromPayment("cancelled")).toBe("cancelled");
    expect(purchaseStatusFromPayment("refunded")).toBe("refunded");
    expect(purchaseStatusFromPayment("charged_back")).toBe("refunded");
    expect(purchaseStatusFromPayment("in_process")).toBe("pending");
    expect(purchaseStatusFromPayment("authorized")).toBe("pending");
    expect(purchaseStatusFromPayment("desconocido")).toBeNull();
  });

  it("aprueba una compra pendiente o rechazada con un pago nuevo", () => {
    expect(nextPurchaseStatus("pending", "approved")).toBe("approved");
    expect(nextPurchaseStatus("rejected", "approved")).toBe("approved");
  });

  it("no retrocede una compra aprobada con eventos tardíos", () => {
    expect(nextPurchaseStatus("approved", "pending")).toBe("approved");
    expect(nextPurchaseStatus("approved", "rejected")).toBe("approved");
    expect(nextPurchaseStatus("approved", "cancelled")).toBe("approved");
  });

  it("solo reembolsa compras aprobadas y no las reabre", () => {
    expect(nextPurchaseStatus("approved", "refunded")).toBe("refunded");
    expect(nextPurchaseStatus("pending", "refunded")).toBe("pending");
    expect(nextPurchaseStatus("refunded", "approved")).toBe("refunded");
  });

  it("rechaza o cancela solo mientras está pendiente", () => {
    expect(nextPurchaseStatus("pending", "rejected")).toBe("rejected");
    expect(nextPurchaseStatus("pending", "cancelled")).toBe("cancelled");
    expect(nextPurchaseStatus("refunded", "cancelled")).toBe("refunded");
  });

  it("valida estados persistidos", () => {
    expect(isPurchaseStatus("approved")).toBe(true);
    expect(isPurchaseStatus("pagado")).toBe(false);
  });
});

describe("caracterización exhaustiva antes de refactorizar", () => {
  it("mapea cada estado de Mercado Pago y rechaza desconocidos y claves heredadas", () => {
    const esperado: Record<string, string | null> = {
      approved: "approved",
      rejected: "rejected",
      cancelled: "cancelled",
      refunded: "refunded",
      charged_back: "refunded",
      pending: "pending",
      in_process: "pending",
      authorized: "pending",
      in_mediation: null,
      APPROVED: null,
      "": null,
      constructor: null,
      toString: null,
      hasOwnProperty: null,
    };
    for (const [entrada, salida] of Object.entries(esperado)) {
      expect(purchaseStatusFromPayment(entrada), entrada).toBe(salida);
    }
    expect(purchaseStatusFromPayment("__proto__")).toBeNull();
  });

  it("tabla completa de transiciones (estado actual × evento entrante)", () => {
    const tabla: Record<PurchaseStatus, Record<PurchaseStatus, PurchaseStatus>> = {
      pending: {
        pending: "pending",
        approved: "approved",
        rejected: "rejected",
        cancelled: "cancelled",
        refunded: "pending",
      },
      approved: {
        pending: "approved",
        approved: "approved",
        rejected: "approved",
        cancelled: "approved",
        refunded: "refunded",
      },
      rejected: {
        pending: "rejected",
        approved: "approved",
        rejected: "rejected",
        cancelled: "rejected",
        refunded: "rejected",
      },
      cancelled: {
        pending: "cancelled",
        approved: "approved",
        rejected: "cancelled",
        cancelled: "cancelled",
        refunded: "cancelled",
      },
      refunded: {
        pending: "refunded",
        approved: "refunded",
        rejected: "refunded",
        cancelled: "refunded",
        refunded: "refunded",
      },
    };
    for (const actual of PURCHASE_STATUSES) {
      for (const entrante of PURCHASE_STATUSES) {
        expect(nextPurchaseStatus(actual, entrante), `${actual} + ${entrante}`).toBe(
          tabla[actual][entrante],
        );
      }
    }
  });
});
