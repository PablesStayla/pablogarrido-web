import { afterEach, describe, expect, it, vi } from "vitest";

const getDbMock = vi.fn();
const getMpPaymentMock = vi.fn();
const verifyWebhookSignatureMock = vi.fn();
const processMpPaymentMock = vi.fn();

vi.mock("@/db", () => ({ getDb: () => getDbMock() }));
vi.mock("@/lib/mercadopago", () => ({
  getMpPayment: (id: string) => getMpPaymentMock(id),
  verifyWebhookSignature: (input: unknown) => verifyWebhookSignatureMock(input),
}));
vi.mock("@/lib/purchases-process", () => ({
  processMpPayment: (input: unknown) => processMpPaymentMock(input),
}));

import { POST } from "../../../apps/web/src/app/api/mp/webhook/route";

describe("POST /api/mp/webhook", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("responde 503 si MP_WEBHOOK_SECRET no está definido", async () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "");
    const res = await POST(new Request("https://pegm.cl/api/mp/webhook", { method: "POST" }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "webhook_disabled" });
  });

  it("responde 400 ante JSON malformado y 401 si la firma es inválida", async () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "mp-secret");

    const malformed = await POST(
      new Request("https://pegm.cl/api/mp/webhook", {
        method: "POST",
        body: "{bad json",
      }),
    );
    expect(malformed.status).toBe(400);

    verifyWebhookSignatureMock.mockReturnValue(false);
    const unsigned = await POST(
      new Request("https://pegm.cl/api/mp/webhook", {
        method: "POST",
        body: JSON.stringify({ type: "payment", data: { id: "123" } }),
      }),
    );
    expect(unsigned.status).toBe(401);
  });

  it("ignora tópicos que no sean payment con 200", async () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "mp-secret");
    verifyWebhookSignatureMock.mockReturnValue(true);

    const res = await POST(
      new Request("https://pegm.cl/api/mp/webhook", {
        method: "POST",
        body: JSON.stringify({ type: "merchant_order", data: { id: "45" } }),
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ignored: true });
    expect(getMpPaymentMock).not.toHaveBeenCalled();
  });

  it("responde 503 cuando falla la consulta del pago o el proceso es reintentable", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("MP_WEBHOOK_SECRET", "mp-secret");
    verifyWebhookSignatureMock.mockReturnValue(true);
    getMpPaymentMock.mockRejectedValueOnce(new Error("timeout"));

    const lookupFail = await POST(
      new Request("https://pegm.cl/api/mp/webhook", {
        method: "POST",
        body: JSON.stringify({ type: "payment", data: { id: "123" } }),
      }),
    );
    expect(lookupFail.status).toBe(503);

    getMpPaymentMock.mockResolvedValueOnce({ id: "123", status: "approved" });
    getDbMock.mockResolvedValueOnce({});
    processMpPaymentMock.mockResolvedValueOnce({ ok: false, retryable: true, error: "db busy" });

    const retryable = await POST(
      new Request("https://pegm.cl/api/mp/webhook", {
        method: "POST",
        body: JSON.stringify({ type: "payment", data: { id: "123" } }),
      }),
    );
    expect(retryable.status).toBe(503);
    errSpy.mockRestore();
  });

  it("procesa pagos válidos y responde 200 con el estado resultante", async () => {
    vi.stubEnv("MP_WEBHOOK_SECRET", "mp-secret");
    verifyWebhookSignatureMock.mockReturnValue(true);
    getMpPaymentMock.mockResolvedValue({ id: "999", status: "approved" });
    getDbMock.mockResolvedValue({});
    processMpPaymentMock.mockResolvedValue({ ok: true, status: "approved" });

    const res = await POST(
      new Request("https://pegm.cl/api/mp/webhook", {
        method: "POST",
        body: JSON.stringify({ type: "payment", data: { id: "999" } }),
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, status: "approved" });
  });
});
