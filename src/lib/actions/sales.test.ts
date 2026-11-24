import { afterEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const revalidatePathMock = vi.fn();
const requireAdminSessionMock = vi.fn();
const auditMock = vi.fn();
const adminGetPurchaseMock = vi.fn();
const mpConfiguredMock = vi.fn();
const searchMpPaymentMock = vi.fn();
const processMpPaymentMock = vi.fn();
const getDbMock = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (u: string) => redirectMock(u) }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidatePathMock(p) }));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/admin-session", () => ({
  requireAdminSession: () => requireAdminSessionMock(),
}));
vi.mock("@/lib/audit", () => ({ audit: (e: unknown) => auditMock(e) }));
vi.mock("@/lib/data", () => ({
  adminGetPurchase: (id: number) => adminGetPurchaseMock(id),
}));
vi.mock("@/lib/mercadopago", () => ({
  mpConfigured: () => mpConfiguredMock(),
  searchMpPaymentByReference: (ref: string) => searchMpPaymentMock(ref),
}));
vi.mock("@/lib/purchases-process", () => ({
  processMpPayment: (input: unknown) => processMpPaymentMock(input),
}));

import { createManualPurchase, retryPurchaseConfirmation, updatePurchaseStatus } from "./sales";

function formOf(id: string) {
  const fd = new FormData();
  fd.set("id", id);
  return fd;
}

describe("actions/sales", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("valida id, configuración MP, existencia de compra y búsqueda de pago", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    getDbMock.mockResolvedValue({});

    await expect(retryPurchaseConfirmation(formOf("abc"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ventas?error=invalid",
    );

    mpConfiguredMock.mockReturnValueOnce(false);
    await expect(retryPurchaseConfirmation(formOf("5"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ventas?error=mp-disabled",
    );

    mpConfiguredMock.mockReturnValue(true);
    adminGetPurchaseMock.mockResolvedValueOnce(undefined);
    await expect(retryPurchaseConfirmation(formOf("5"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ventas?error=missing-id",
    );

    adminGetPurchaseMock.mockResolvedValueOnce({ id: 5, status: "pending" });
    searchMpPaymentMock.mockRejectedValueOnce(new Error("MP timeout"));
    await expect(retryPurchaseConfirmation(formOf("5"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ventas?error=payment-not-found",
    );
  });

  it("procesa, audita y revalida cuando el pago se confirma correctamente", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    getDbMock.mockResolvedValue({});
    mpConfiguredMock.mockReturnValue(true);
    adminGetPurchaseMock.mockResolvedValue({ id: 7, status: "pending" });
    searchMpPaymentMock.mockResolvedValue({ id: 999, status: "approved" });
    processMpPaymentMock.mockResolvedValue({ ok: true, status: "approved" });

    await expect(retryPurchaseConfirmation(formOf("7"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin/ventas?retried=1",
    );

    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "purchase.retry",
        before: { status: "pending" },
        after: { status: "approved", ok: true },
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/ventas");
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin");
  });

  it("createManualPurchase registra compra manual aprobada e ítem en transacción", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    const insertCalls: unknown[] = [];
    getDbMock.mockResolvedValue({
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 3, slug: "flotacion", title: "Flotación", priceClp: 35000 }],
          }),
        }),
      }),
      transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          insert: () => ({
            values: (val: unknown) => {
              insertCalls.push(val);
              return { returning: async () => [{ id: 101 }] };
            },
          }),
        }),
    });

    const fd = new FormData();
    fd.set("buyerName", "Ana Pérez");
    fd.set("buyerEmail", "ana@minera.cl");
    fd.set("productType", "course");
    fd.set("productId", "3");
    fd.set("customAmountClp", "0");

    await expect(createManualPurchase(fd)).rejects.toThrow("NEXT_REDIRECT:/admin/ventas?created=1");
    expect(insertCalls).toHaveLength(2);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ event: "purchase.manual_create" }),
    );
  });

  it("updatePurchaseStatus actualiza el estado y registra before/after", async () => {
    requireAdminSessionMock.mockResolvedValue({ email: "admin@pegm.cl" });
    adminGetPurchaseMock.mockResolvedValue({ id: 9, status: "approved" });
    const updateWhere = vi.fn(async () => undefined);
    getDbMock.mockResolvedValue({
      update: () => ({ set: () => ({ where: updateWhere }) }),
    });

    const fd = new FormData();
    fd.set("id", "9");
    fd.set("status", "refunded");

    await expect(updatePurchaseStatus(fd)).rejects.toThrow("NEXT_REDIRECT:/admin/ventas?saved=1");
    expect(updateWhere).toHaveBeenCalledTimes(1);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "purchase.status_update",
        before: { status: "approved" },
        after: { status: "refunded" },
      }),
    );
  });
});
