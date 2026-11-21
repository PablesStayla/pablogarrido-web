import { describe, expect, it } from "vitest";
import { isPurchaseStatus, nextPurchaseStatus, purchaseStatusFromPayment } from "@/lib/purchases";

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
