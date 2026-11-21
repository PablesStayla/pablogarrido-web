"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { type CheckoutItem, checkoutItemSchema, checkoutPayload } from "@/lib/cart";
import { getPurchasableCourses, getPurchasableTemplates } from "@/lib/data";
import { createMpPreference, mpConfigured } from "@/lib/mercadopago";
import { createPurchaseToken, hashPurchaseToken } from "@/lib/purchase-token";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { checkoutSchema } from "@/lib/validation";

/**
 * Checkout público: valida el carrito, tarifa desde la base de datos, crea la
 * compra pendiente y una preferencia de Checkout Pro. Los precios del
 * navegador nunca se usan.
 */

export type CheckoutState = {
  error?: string;
  field?: "buyerName" | "buyerEmail" | "items";
  redirectTo?: string;
};

type Snapshot = {
  productType: "course" | "template";
  productId: number;
  slug: string;
  title: string;
  unitPriceClp: number;
};

const CHECKOUT_PER_HOUR = 10;
const CHECKOUT_FAILED = {
  error: "No se pudo iniciar el pago en este momento. Intenta de nuevo o escríbeme por correo.",
};

function validationError(error: z.ZodError): CheckoutState {
  const issue = error.issues[0];
  const path = issue?.path[0];
  const field =
    path === "buyerName" || path === "buyerEmail" || path === "items" ? path : undefined;
  return { error: issue?.message ?? "Revisa los datos del formulario.", field };
}

async function priceItems(requested: CheckoutItem[]): Promise<Snapshot[] | null> {
  const courseIds = requested.filter((item) => item.type === "course").map((item) => item.id);
  const templateIds = requested.filter((item) => item.type === "template").map((item) => item.id);
  try {
    const [courses, templates] = await Promise.all([
      getPurchasableCourses(courseIds),
      getPurchasableTemplates(templateIds),
    ]);
    const byKey = new Map<string, { slug: string; title: string; priceClp: number }>();
    for (const course of courses) {
      byKey.set(`course:${course.id}`, {
        slug: course.slug,
        title: course.title,
        priceClp: course.priceClp,
      });
    }
    for (const template of templates) {
      byKey.set(`template:${template.id}`, {
        slug: template.slug,
        title: template.title,
        priceClp: template.priceClp,
      });
    }
    return requested.map((item) => {
      const product = byKey.get(`${item.type}:${item.id}`);
      if (!product) throw new Error("producto no disponible");
      return {
        productType: item.type,
        productId: item.id,
        slug: product.slug,
        title: product.title,
        unitPriceClp: product.priceClp,
      };
    });
  } catch {
    return null;
  }
}

async function createPurchase(
  db: Db,
  values: { tokenHash: string; buyerName: string; buyerEmail: string; amountClp: number },
  snapshots: Snapshot[],
) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(t.purchases)
      .values({
        publicTokenHash: values.tokenHash,
        buyerName: values.buyerName,
        buyerEmail: values.buyerEmail,
        amountClp: values.amountClp,
      })
      .returning();
    if (!row) throw new Error("no se pudo crear la compra");
    await tx.insert(t.purchaseItems).values(
      snapshots.map((item) => ({
        purchaseId: row.id,
        productType: item.productType,
        productId: item.productId,
        slug: item.slug,
        title: item.title,
        unitPriceClp: item.unitPriceClp,
      })),
    );
    return row;
  });
}

async function cancelPurchase(id: number): Promise<void> {
  try {
    const db = await getDb();
    await db
      .update(t.purchases)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(t.purchases.id, id));
  } catch {
    // La compra queda pendiente sin preferencia; el panel la muestra.
  }
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

function parseItems(raw: FormDataEntryValue | null): CheckoutItem[] | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  try {
    const parsed = z.array(checkoutItemSchema).max(20).safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const unique: CheckoutItem[] = [];
    for (const item of parsed.data) {
      if (!unique.some((current) => current.type === item.type && current.id === item.id)) {
        unique.push(item);
      }
    }
    return unique;
  } catch {
    return null;
  }
}

export async function startCheckout(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  if (String(formData.get("empresa") ?? "").trim()) return { redirectTo: "/cursos" };

  const items = parseItems(formData.get("items"));
  const parsed = checkoutSchema.safeParse({
    buyerName: String(formData.get("buyerName") ?? ""),
    buyerEmail: String(formData.get("buyerEmail") ?? ""),
    items: items ?? [],
  });
  if (!parsed.success) return validationError(parsed.error);
  if (!mpConfigured()) {
    return {
      error:
        "El pago en línea aún no está configurado. Escríbeme y coordinamos la compra por correo.",
    };
  }

  const allowed = await consumeRateLimit(
    rateLimitKey("checkout", clientIp(await headers())),
    CHECKOUT_PER_HOUR,
    60 * 60 * 1000,
  );
  if (!allowed) return { error: "Demasiados intentos de compra. Intenta más tarde." };

  const snapshots = await priceItems(checkoutPayload(parsed.data.items));
  if (!snapshots) {
    return { error: "Alguno de los productos ya no está disponible. Actualiza el carrito." };
  }

  const total = snapshots.reduce((sum, item) => sum + item.unitPriceClp, 0);
  const token = createPurchaseToken();
  const base = siteUrl();
  let purchaseId: number | null = null;

  try {
    const db = await getDb();
    const purchase = await createPurchase(
      db,
      {
        tokenHash: hashPurchaseToken(token),
        buyerName: parsed.data.buyerName,
        buyerEmail: parsed.data.buyerEmail,
        amountClp: total,
      },
      snapshots,
    );
    purchaseId = purchase.id;

    const thankYou = `${base}/cursos/gracias?purchase=${encodeURIComponent(token)}`;
    const preference = await createMpPreference({
      items: snapshots.map((item) => ({
        id: `${item.productType}:${item.productId}`,
        title: item.title,
        quantity: 1,
        unit_price: item.unitPriceClp,
        currency_id: "CLP",
      })),
      payer: { name: parsed.data.buyerName, email: parsed.data.buyerEmail },
      external_reference: String(purchase.id),
      notification_url: `${base}/api/mp/webhook`,
      back_urls: {
        success: thankYou,
        pending: `${thankYou}&estado=pendiente`,
        failure: `${thankYou}&estado=fallido`,
      },
      auto_return: "approved",
      statement_descriptor: "PABLOGARRIDO",
    });

    await db
      .update(t.purchases)
      .set({ mpPreferenceId: preference.id, updatedAt: new Date() })
      .where(eq(t.purchases.id, purchase.id));

    return { redirectTo: preference.init_point };
  } catch (error) {
    if (purchaseId !== null) await cancelPurchase(purchaseId);
    console.error(
      JSON.stringify({
        level: "error",
        msg: "checkout: no se pudo crear la preferencia",
        err: error instanceof Error ? error.message : String(error),
      }),
    );
    return CHECKOUT_FAILED;
  }
}
