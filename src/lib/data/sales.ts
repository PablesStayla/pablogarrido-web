import { and, asc, count, desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as t from "@/db/schema";
import { firstCount, likeTerm } from "@/lib/data/shared";
import { hashPurchaseToken } from "@/lib/purchase-token";
import type { PurchaseStatus } from "@/lib/purchases";

export type PurchaseRow = typeof t.purchases.$inferSelect;
export type PurchaseItemRow = typeof t.purchaseItems.$inferSelect;
export type PurchaseWithItems = PurchaseRow & { items: PurchaseItemRow[] };

/** Compra + productos para la página de gracias, buscada por token público. */
export async function getPurchaseByPublicToken(
  token: string,
): Promise<{ purchase: PurchaseRow; items: PurchaseItemRow[] } | null> {
  const clean = token.trim();
  if (clean.length < 20 || clean.length > 120) return null;
  const db = await getDb();
  const [purchase] = await db
    .select()
    .from(t.purchases)
    .where(eq(t.purchases.publicTokenHash, hashPurchaseToken(clean)))
    .limit(1);
  if (!purchase) return null;
  const items = await db
    .select()
    .from(t.purchaseItems)
    .where(eq(t.purchaseItems.purchaseId, purchase.id))
    .orderBy(asc(t.purchaseItems.id));
  return { purchase, items };
}

function purchaseSearchFilter(status: PurchaseStatus | undefined, query: string) {
  const term = query.trim();
  const filters = [
    status ? eq(t.purchases.status, status) : undefined,
    term
      ? or(
          ilike(t.purchases.buyerName, likeTerm(term)),
          ilike(t.purchases.buyerEmail, likeTerm(term)),
        )
      : undefined,
  ].filter(Boolean);
  return filters.length > 0 ? and(...filters) : undefined;
}

export async function adminAllPurchases({
  status,
  query = "",
}: {
  status?: PurchaseStatus;
  query?: string;
} = {}): Promise<PurchaseWithItems[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(t.purchases)
    .where(purchaseSearchFilter(status, query))
    .orderBy(desc(t.purchases.createdAt), desc(t.purchases.id))
    .limit(200);
  if (rows.length === 0) return [];
  const items = await db
    .select()
    .from(t.purchaseItems)
    .where(
      inArray(
        t.purchaseItems.purchaseId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(t.purchaseItems.id));
  return rows.map((row) => ({
    ...row,
    items: items.filter((item) => item.purchaseId === row.id),
  }));
}

export async function adminGetPurchase(id: number): Promise<PurchaseRow | undefined> {
  const db = await getDb();
  return (await db.select().from(t.purchases).where(eq(t.purchases.id, id)).limit(1))[0];
}

export async function adminPurchaseStats() {
  const db = await getDb();
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const [approved, pending, revenue, monthRevenue] = await Promise.all([
    db.select({ value: count() }).from(t.purchases).where(eq(t.purchases.status, "approved")),
    db.select({ value: count() }).from(t.purchases).where(eq(t.purchases.status, "pending")),
    db
      .select({ value: sql<number>`coalesce(sum(${t.purchases.amountClp}), 0)::int` })
      .from(t.purchases)
      .where(eq(t.purchases.status, "approved")),
    db
      .select({ value: sql<number>`coalesce(sum(${t.purchases.amountClp}), 0)::int` })
      .from(t.purchases)
      .where(and(eq(t.purchases.status, "approved"), gte(t.purchases.createdAt, monthStart))),
  ]);
  return {
    approved: firstCount(approved),
    pending: firstCount(pending),
    revenueClp: firstCount(revenue),
    monthRevenueClp: firstCount(monthRevenue),
  };
}

export type PaymentEventRow = typeof t.paymentEvents.$inferSelect;

/** Últimos eventos de webhook recibidos de Mercado Pago para diagnóstico en /admin/ventas. */
export async function adminRecentPaymentEvents(limit = 20): Promise<PaymentEventRow[]> {
  try {
    const db = await getDb();
    return await db
      .select()
      .from(t.paymentEvents)
      .orderBy(desc(t.paymentEvents.receivedAt), desc(t.paymentEvents.id))
      .limit(limit);
  } catch {
    return [];
  }
}
