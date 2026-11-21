"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { requireAdminSession } from "@/lib/admin-session";
import { audit } from "@/lib/audit";
import { adminGetPurchase } from "@/lib/data";
import { mpConfigured, searchMpPaymentByReference } from "@/lib/mercadopago";
import { processMpPayment } from "@/lib/purchases-process";
import { purchaseIdSchema } from "@/lib/validation";

/** Reintento manual de confirmación de una compra desde el panel de ventas. */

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

export async function retryPurchaseConfirmation(formData: FormData): Promise<void> {
  const user = await requireAdminSession();
  const parsed = purchaseIdSchema.safeParse(formData.get("id"));
  if (!parsed.success) back("invalid");
  if (!mpConfigured()) back("mp-disabled");

  const purchase = await adminGetPurchase(parsed.data);
  if (!purchase) back("missing-id");

  const payment = await findPayment(purchase.id);
  if (!payment) back("payment-not-found");

  let ok = false;
  let nextStatus = purchase.status;
  try {
    const result = await processMpPayment({
      db: await getDb(),
      payment,
      topic: "admin.retry",
      payload: { source: "admin", purchaseId: purchase.id },
    });
    ok = result.ok;
    nextStatus = result.status ?? purchase.status;
  } catch {
    back("retry-failed");
  }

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
