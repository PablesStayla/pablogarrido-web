"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { adminGetPurchase } from "@/lib/data";
import { mpConfigured, searchMpPaymentByReference } from "@/lib/mercadopago";
import { createPurchaseToken, hashPurchaseToken } from "@/lib/purchase-token";
import { processMpPayment } from "@/lib/purchases-process";
import {
  manualPurchaseSchema,
  purchaseIdSchema,
  updatePurchaseStatusSchema,
} from "@/lib/validation";

/** Operaciones del panel de ventas: reintentos MP, ventas manuales y cambio de estado. */

function back(code: string): never {
  redirect(`/admin/ventas?error=${code}`);
}

async function findPayment(purchaseId: number) {
  try {
    return await searchMpPaymentByReference(String(purchaseId));
  } catch {
    return null;
  }
}

async function executeMpRetry(purchase: { id: number; status: string }) {
  const payment = await findPayment(purchase.id);
  if (!payment) back("payment-not-found");
  try {
    const result = await processMpPayment({
      db: await getDb(),
      payment,
      topic: "admin.retry",
      payload: { source: "admin", purchaseId: purchase.id },
    });
    return { ok: result.ok, nextStatus: result.status ?? purchase.status };
  } catch {
    back("retry-failed");
  }
}

export async function retryPurchaseConfirmation(formData: FormData): Promise<void> {
  const user = await requireAdminSession();
  const parsed = purchaseIdSchema.safeParse(formData.get("id"));
  if (!parsed.success) back("invalid");
  if (!mpConfigured()) back("mp-disabled");

  const purchase = await adminGetPurchase(parsed.data);
  if (!purchase) back("missing-id");

  const { ok, nextStatus } = await executeMpRetry(purchase);
  await audit({
    userEmail: user.email,
    action: "reintentó",
    entity: "compra",
    detail: `#${purchase.id}`,
    event: "purchase.retry",
    before: { status: purchase.status },
    after: { status: nextStatus, ok },
  });
  revalidatePath("/admin/ventas");
  revalidatePath("/admin");
  redirect(ok ? "/admin/ventas?retried=1" : "/admin/ventas?error=retry-failed");
}

type CatalogProduct = { id: number; slug: string; title: string; priceClp: number };

async function lookupCatalogProduct(
  db: Db,
  productType: "course" | "template",
  productId: number,
): Promise<CatalogProduct | undefined> {
  if (productType === "course") {
    return (
      await db
        .select({
          id: t.courses.id,
          slug: t.courses.slug,
          title: t.courses.title,
          priceClp: t.courses.priceClp,
        })
        .from(t.courses)
        .where(and(eq(t.courses.id, productId), isNull(t.courses.deletedAt)))
        .limit(1)
    )[0];
  }
  return (
    await db
      .select({
        id: t.templates.id,
        slug: t.templates.slug,
        title: t.templates.title,
        priceClp: t.templates.priceClp,
      })
      .from(t.templates)
      .where(and(eq(t.templates.id, productId), isNull(t.templates.deletedAt)))
      .limit(1)
  )[0];
}

function parseManualPurchaseForm(formData: FormData) {
  const rawCustom = formData.get("customAmountClp");
  return manualPurchaseSchema.safeParse({
    buyerName: String(formData.get("buyerName") ?? ""),
    buyerEmail: String(formData.get("buyerEmail") ?? ""),
    productType: String(formData.get("productType") ?? ""),
    productId: formData.get("productId"),
    customAmountClp: typeof rawCustom === "string" ? rawCustom : undefined,
  });
}

/** Registra una venta manual (transferencia directa o cortesía) con registro auditado. */
export async function createManualPurchase(formData: FormData): Promise<void> {
  const user = await requireAdminSession();
  const parsed = parseManualPurchaseForm(formData);
  if (!parsed.success) back("invalid");

  const db = await getDb();
  const { buyerName, buyerEmail, productType, productId, customAmountClp } = parsed.data;
  const product = await lookupCatalogProduct(db, productType, productId);
  if (!product) back("missing-id");

  const amountClp = customAmountClp ?? product.priceClp;
  const tokenHash = hashPurchaseToken(createPurchaseToken());

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(t.purchases)
      .values({
        publicTokenHash: tokenHash,
        buyerName,
        buyerEmail,
        amountClp,
        status: "approved",
        source: "manual",
      })
      .returning({ id: t.purchases.id });
    await tx.insert(t.purchaseItems).values({
      purchaseId: row.id,
      productType,
      productId: product.id,
      slug: product.slug,
      title: product.title,
      unitPriceClp: amountClp,
    });
    return row;
  });

  await audit({
    userEmail: user.email,
    action: "registró venta manual",
    entity: "compra",
    detail: `#${created.id} · ${product.title}`,
    event: "purchase.manual_create",
    after: { buyerEmail, amountClp, productType, productId: product.id },
  });
  revalidatePath("/admin/ventas");
  revalidatePath("/admin");
  redirect("/admin/ventas?created=1");
}

/** Permite actualizar el estado operativo de una compra (aprobar, reembolsar o cancelar). */
export async function updatePurchaseStatus(formData: FormData): Promise<void> {
  const user = await requireAdminSession();
  const parsed = updatePurchaseStatusSchema.safeParse({
    id: formData.get("id"),
    status: String(formData.get("status") ?? ""),
  });
  if (!parsed.success) back("invalid");

  const purchase = await adminGetPurchase(parsed.data.id);
  if (!purchase) back("missing-id");

  if (purchase.status !== parsed.data.status) {
    const db = await getDb();
    await db
      .update(t.purchases)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(t.purchases.id, purchase.id));
    await audit({
      userEmail: user.email,
      action: "actualizó estado",
      entity: "compra",
      detail: `#${purchase.id}`,
      event: "purchase.status_update",
      before: { status: purchase.status },
      after: { status: parsed.data.status },
    });
  }

  revalidatePath("/admin/ventas");
  revalidatePath("/admin");
  redirect("/admin/ventas?saved=1");
}
