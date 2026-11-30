"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { type Db, getDb } from "@/db";
import * as t from "@/db/schema";
import { type CheckoutItem, checkoutPayload } from "@/lib/cart";
import { getPurchasableCourses, getPurchasableTemplates } from "@/lib/data";
import { createMpPreference, mpConfigured } from "@/lib/mercadopago";
import { createPurchaseToken, hashPurchaseToken } from "@/lib/purchase-token";
import { clientIp, consumeRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { checkoutItemSchema, checkoutSchema } from "@/lib/validation";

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

type ValidatedCheckout = z.infer<typeof checkoutSchema>;

const CHECKOUT_PER_HOUR = 10;
const CHECKOUT_FIELDS = new Set<string>(["buyerName", "buyerEmail", "items"]);
const CHECKOUT_FAILED: CheckoutState = {
  error: "No se pudo iniciar el pago en este momento. Intenta de nuevo o escríbeme por correo.",
};

function fieldText(formData: FormData, key: string): string {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw : "";
}

function checkoutFieldOf(issue: z.ZodIssue | undefined): CheckoutState["field"] {
  const path = issue ? String(issue.path[0] ?? "") : "";
  return CHECKOUT_FIELDS.has(path) ? (path as CheckoutState["field"]) : undefined;
}

function validationError(error: z.ZodError): CheckoutState {
  const issue = error.issues[0];
  return {
    error: issue ? issue.message : "Revisa los datos del formulario.",
    field: checkoutFieldOf(issue),
  };
}

function indexPurchasable(
  courses: { id: number; slug: string; title: string; priceClp: number }[],
  templates: { id: number; slug: string; title: string; priceClp: number }[],
) {
  const byKey = new Map<string, { slug: string; title: string; priceClp: number }>();
  for (const course of courses) byKey.set(`course:${course.id}`, course);
  for (const template of templates) byKey.set(`template:${template.id}`, template);
  return byKey;
}

async function priceItems(requested: CheckoutItem[]): Promise<Snapshot[] | null> {
  const courseIds = requested.filter((item) => item.type === "course").map((item) => item.id);
  const templateIds = requested.filter((item) => item.type === "template").map((item) => item.id);
  try {
    const [courses, templates] = await Promise.all([
      getPurchasableCourses(courseIds),
      getPurchasableTemplates(templateIds),
    ]);
    const byKey = indexPurchasable(courses, templates);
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
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || "http://localhost:3000").replace(/\/+$/, "");
}

function deduplicateItems(items: CheckoutItem[]): CheckoutItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function parseItems(raw: FormDataEntryValue | null): CheckoutItem[] {
  if (typeof raw !== "string" || raw.trim() === "") return [];
  try {
    const parsed = z.array(checkoutItemSchema).max(20).safeParse(JSON.parse(raw));
    return parsed.success ? deduplicateItems(parsed.data) : [];
  } catch {
    return [];
  }
}

async function checkCheckoutGuards(): Promise<CheckoutState | null> {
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
  return allowed ? null : { error: "Demasiados intentos de compra. Intenta más tarde." };
}

function buildPreferenceBody(
  data: ValidatedCheckout,
  snapshots: Snapshot[],
  purchaseId: number,
  token: string,
) {
  const base = siteUrl();
  const thankYou = `${base}/cursos/gracias?purchase=${encodeURIComponent(token)}`;
  return {
    items: snapshots.map((item) => ({
      id: `${item.productType}:${item.productId}`,
      title: item.title,
      quantity: 1,
      unit_price: item.unitPriceClp,
      currency_id: "CLP" as const,
    })),
    payer: { name: data.buyerName, email: data.buyerEmail },
    external_reference: String(purchaseId),
    notification_url: `${base}/api/mp/webhook`,
    back_urls: {
      success: thankYou,
      pending: `${thankYou}&estado=pendiente`,
      failure: `${thankYou}&estado=fallido`,
    },
    auto_return: "approved" as const,
    statement_descriptor: "PABLOGARRIDO",
  };
}

async function runCheckoutFlow(
  data: ValidatedCheckout,
  snapshots: Snapshot[],
): Promise<CheckoutState> {
  const total = snapshots.reduce((sum, item) => sum + item.unitPriceClp, 0);
  const token = createPurchaseToken();
  let purchaseId: number | null = null;
  try {
    const db = await getDb();
    const purchase = await createPurchase(
      db,
      {
        tokenHash: hashPurchaseToken(token),
        buyerName: data.buyerName,
        buyerEmail: data.buyerEmail,
        amountClp: total,
      },
      snapshots,
    );
    purchaseId = purchase.id;
    const preference = await createMpPreference(
      buildPreferenceBody(data, snapshots, purchase.id, token),
    );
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

export async function startCheckout(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  if (fieldText(formData, "empresa").trim()) return { redirectTo: "/cursos" };

  const parsed = checkoutSchema.safeParse({
    buyerName: fieldText(formData, "buyerName"),
    buyerEmail: fieldText(formData, "buyerEmail"),
    items: parseItems(formData.get("items")),
  });
  if (!parsed.success) return validationError(parsed.error);

  const blocked = await checkCheckoutGuards();
  if (blocked) return blocked;

  const snapshots = await priceItems(checkoutPayload(parsed.data.items));
  if (!snapshots) {
    return { error: "Alguno de los productos ya no está disponible. Actualiza el carrito." };
  }
  return runCheckoutFlow(parsed.data, snapshots);
}
