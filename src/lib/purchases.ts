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
// Map (no objeto literal): un estado como "constructor" o "__proto__" no resuelve a nada.
const ESTADO_DESDE_MERCADO_PAGO = new Map<string, PurchaseStatus>([
  ["approved", "approved"],
  ["rejected", "rejected"],
  ["cancelled", "cancelled"],
  ["refunded", "refunded"],
  ["charged_back", "refunded"],
  ["pending", "pending"],
  ["in_process", "pending"],
  ["authorized", "pending"],
]);

export function purchaseStatusFromPayment(status: string): PurchaseStatus | null {
  return ESTADO_DESDE_MERCADO_PAGO.get(status) ?? null;
}

/**
 * Transición idempotente:
 * - `approved` siempre gana (un segundo intento puede aprobar una compra rechazada).
 * - `refunded` solo aplica sobre una compra aprobada.
 * - `rejected`/`cancelled` solo aplican mientras la compra sigue pendiente.
 * - `pending` no modifica nada.
 */
/** Qué hace cada evento entrante con el estado actual (ver reglas arriba). */
const TRANSICION: Record<PurchaseStatus, (current: PurchaseStatus) => PurchaseStatus> = {
  approved: (current) => (current === "refunded" ? current : "approved"),
  refunded: (current) => (current === "approved" ? "refunded" : current),
  rejected: (current) => (current === "pending" ? "rejected" : current),
  cancelled: (current) => (current === "pending" ? "cancelled" : current),
  pending: (current) => current,
};

export function nextPurchaseStatus(
  current: PurchaseStatus,
  incoming: PurchaseStatus,
): PurchaseStatus {
  return TRANSICION[incoming](current);
}
