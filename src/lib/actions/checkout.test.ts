import { afterEach, describe, expect, it, vi } from "vitest";

const getDbMock = vi.fn();
const getPurchasableCoursesMock = vi.fn();
const getPurchasableTemplatesMock = vi.fn();
const mpConfiguredMock = vi.fn();
const createMpPreferenceMock = vi.fn();
const consumeRateLimitMock = vi.fn();

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));
vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/data", () => ({
  getPurchasableCourses: (ids: number[]) => getPurchasableCoursesMock(ids),
  getPurchasableTemplates: (ids: number[]) => getPurchasableTemplatesMock(ids),
}));
vi.mock("@/lib/mercadopago", () => ({
  mpConfigured: () => mpConfiguredMock(),
  createMpPreference: (body: unknown) => createMpPreferenceMock(body),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientIp: () => "203.0.113.9",
  rateLimitKey: (scope: string, id: string) => `${scope}:${id}`,
  consumeRateLimit: (...args: unknown[]) => consumeRateLimitMock(...args),
}));

import { startCheckout } from "./checkout";

function makeCheckoutForm(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

describe("actions/checkout", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("redirige silenciosamente si el honeypot viene relleno", async () => {
    const res = await startCheckout({}, makeCheckoutForm({ empresa: "Spam Corp" }));
    expect(res).toEqual({ redirectTo: "/cursos" });
  });

  it("retorna error de validación cuando faltan datos o el carrito está vacío", async () => {
    const res = await startCheckout(
      {},
      makeCheckoutForm({ buyerName: "A", buyerEmail: "mal", items: "[]" }),
    );
    expect(res.error).toBeTruthy();
    expect(res.field).toBeDefined();
  });

  it("informa cuando Mercado Pago no está configurado o excede el rate limit", async () => {
    const validForm = makeCheckoutForm({
      buyerName: "Ana Pérez",
      buyerEmail: "ana@minera.cl",
      items: JSON.stringify([{ type: "course", id: 1 }]),
    });

    mpConfiguredMock.mockReturnValueOnce(false);
    const unconfigured = await startCheckout({}, validForm);
    expect(unconfigured.error).toContain("no está configurado");

    mpConfiguredMock.mockReturnValueOnce(true);
    consumeRateLimitMock.mockResolvedValueOnce(false);
    const limited = await startCheckout({}, validForm);
    expect(limited.error).toContain("Demasiados intentos");
  });

  it("rechaza productos no disponibles en BD sin confiar en el navegador", async () => {
    mpConfiguredMock.mockReturnValue(true);
    consumeRateLimitMock.mockResolvedValue(true);
    getPurchasableCoursesMock.mockResolvedValue([]);
    getPurchasableTemplatesMock.mockResolvedValue([]);

    const res = await startCheckout(
      {},
      makeCheckoutForm({
        buyerName: "Ana Pérez",
        buyerEmail: "ana@minera.cl",
        items: JSON.stringify([{ type: "course", id: 99 }]),
      }),
    );
    expect(res.error).toContain("ya no está disponible");
  });

  it("crea la compra con precios de BD, genera preferencia MP y retorna init_point", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://pegm.cl");
    mpConfiguredMock.mockReturnValue(true);
    consumeRateLimitMock.mockResolvedValue(true);
    getPurchasableCoursesMock.mockResolvedValue([
      { id: 1, slug: "flotacion", title: "Flotación", priceClp: 59900 },
    ]);
    getPurchasableTemplatesMock.mockResolvedValue([]);

    const updateSetMock = vi.fn(() => ({ where: async () => undefined }));
    getDbMock.mockResolvedValue({
      transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          insert: () => ({
            values: () => ({
              returning: async () => [{ id: 77 }],
            }),
          }),
        }),
      update: () => ({ set: updateSetMock }),
    });
    createMpPreferenceMock.mockResolvedValue({
      id: "pref-123",
      init_point: "https://mercadopago.cl/checkout/pref-123",
    });

    const res = await startCheckout(
      {},
      makeCheckoutForm({
        buyerName: "Ana Pérez",
        buyerEmail: "ana@minera.cl",
        items: JSON.stringify([
          { type: "course", id: 1 },
          { type: "course", id: 1 },
        ]),
      }),
    );

    expect(res).toEqual({ redirectTo: "https://mercadopago.cl/checkout/pref-123" });
    expect(createMpPreferenceMock).toHaveBeenCalledWith(
      expect.objectContaining({
        external_reference: "77",
        notification_url: "https://pegm.cl/api/mp/webhook",
        items: [
          expect.objectContaining({
            id: "course:1",
            unit_price: 59900,
            currency_id: "CLP",
          }),
        ],
      }),
    );
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ mpPreferenceId: "pref-123" }),
    );
  });

  it("cancela la compra pendiente si falla la creación de la preferencia en MP", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mpConfiguredMock.mockReturnValue(true);
    consumeRateLimitMock.mockResolvedValue(true);
    getPurchasableCoursesMock.mockResolvedValue([
      { id: 1, slug: "flotacion", title: "Flotación", priceClp: 59900 },
    ]);
    getPurchasableTemplatesMock.mockResolvedValue([]);

    const updateSetMock = vi.fn(() => ({ where: async () => undefined }));
    getDbMock.mockResolvedValue({
      transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          insert: () => ({
            values: () => ({
              returning: async () => [{ id: 88 }],
            }),
          }),
        }),
      update: () => ({ set: updateSetMock }),
    });
    createMpPreferenceMock.mockRejectedValue(new Error("MP 500"));

    const res = await startCheckout(
      {},
      makeCheckoutForm({
        buyerName: "Ana Pérez",
        buyerEmail: "ana@minera.cl",
        items: JSON.stringify([{ type: "course", id: 1 }]),
      }),
    );

    expect(res.error).toContain("No se pudo iniciar el pago");
    expect(updateSetMock).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelled" }));
    errSpy.mockRestore();
  });
});
