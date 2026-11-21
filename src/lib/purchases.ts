/**
 * Máquina de estados de compras. El webhook de Mercado Pago y el reintento
 * manual del panel pasan por aquí: las transiciones se deciden en el servidor
 * y los eventos tardíos nunca hacen retroceder una compra aprobada.
 */

export const PURCHASE_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "refunded",
] as const;

export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
  cancelled: "Cancelada",
  refunded: "Reembolsada",
};

export function isPurchaseStatus(value: string): value is PurchaseStatus {
  return (PURCHASE_STATUSES as readonly string[]).includes(value);
}

/** Estado de Mercado Pago → estado interno. `null` = no reconocido (no tocar). */
export function purchaseStatusFromPayment(status: string): PurchaseStatus | null {
  switch (status) {
    case "approved":
      return "approved";
    case "rejected":
      return "rejected";
    case "cancelled":
      return "cancelled";
    case "refunded":
    case "charged_back":
      return "refunded";
    case "pending":
    case "in_process":
    case "authorized":
      return "pending";
    default:
      return null;
  }
}

/**
 * Transición idempotente:
 * - `approved` siempre gana (un segundo intento puede aprobar una compra rechazada).
 * - `refunded` solo aplica sobre una compra aprobada.
 * - `rejected`/`cancelled` solo aplican mientras la compra sigue pendiente.
 * - `pending` no modifica nada.
 */
export function nextPurchaseStatus(
  current: PurchaseStatus,
  incoming: PurchaseStatus,
): PurchaseStatus {
  if (incoming === "approved") return current === "refunded" ? current : "approved";
  if (incoming === "refunded") return current === "approved" ? "refunded" : current;
  if (incoming === "rejected" || incoming === "cancelled") {
    return current === "pending" ? incoming : current;
  }
  return current;
}
