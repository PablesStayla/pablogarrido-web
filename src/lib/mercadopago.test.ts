import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildSignatureManifest,
  createMpPreference,
  getMpPayment,
  type MpPreferenceInput,
  searchMpPaymentByReference,
  verifyWebhookSignature,
} from "@/lib/mercadopago";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const SECRET = "secreto-webhook";
const TS = 1_700_000_000;

const PREFERENCE_INPUT: MpPreferenceInput = {
  items: [
    { id: "course:1", title: "Flotación", quantity: 1, unit_price: 49990, currency_id: "CLP" },
  ],
  payer: { name: "Ana", email: "ana@example.com" },
  external_reference: "7",
  notification_url: "https://sitio.test/api/mp/webhook",
  back_urls: {
    success: "https://sitio.test/cursos/gracias?purchase=t",
    pending: "https://sitio.test/cursos/gracias?purchase=t&estado=pendiente",
    failure: "https://sitio.test/cursos/gracias?purchase=t&estado=fallido",
  },
  auto_return: "approved",
};

function signedHeader(dataId: string, requestId: string, ts = TS, secret = SECRET): string {
  const v1 = createHmac("sha256", secret)
    .update(buildSignatureManifest(dataId, requestId, String(ts)))
    .digest("hex");
  return `ts=${ts},v1=${v1}`;
}

describe("firma del webhook", () => {
  it("acepta una firma válida y reciente", () => {
    const ok = verifyWebhookSignature({
      signature: signedHeader("123", "req-1"),
      requestId: "req-1",
      dataId: "123",
      secret: SECRET,
      now: TS * 1000,
    });
    expect(ok).toBe(true);
  });

  it("rechaza firma inválida, secreto ausente o cabeceras incompletas", () => {
    const base = {
      signature: signedHeader("123", "req-1"),
      requestId: "req-1",
      dataId: "123",
      secret: SECRET,
      now: TS * 1000,
    };
    expect(verifyWebhookSignature({ ...base, signature: "ts=1,v1=deadbeef" })).toBe(false);
    expect(verifyWebhookSignature({ ...base, secret: null })).toBe(false);
    expect(verifyWebhookSignature({ ...base, requestId: null, secret: SECRET })).toBe(false);
    expect(verifyWebhookSignature({ ...base, dataId: null, secret: SECRET })).toBe(false);
    expect(verifyWebhookSignature({ ...base, signature: null, secret: SECRET })).toBe(false);
  });

  it("rechaza una firma correcta pero fuera de la ventana anti-replay", () => {
    expect(
      verifyWebhookSignature({
        signature: signedHeader("123", "req-1"),
        requestId: "req-1",
        dataId: "123",
        secret: SECRET,
        now: (TS + 600) * 1000,
      }),
    ).toBe(false);
  });
});

describe("cliente REST", () => {
  it("crea la preferencia con token, items y URLs de retorno", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "token-test");
    vi.stubEnv("MP_API_BASE", "https://mp.test/");
    const fetchMock = vi.fn(async () =>
      Response.json({ id: "pref-1", init_point: "https://mp.test/checkout/pref-1" }),
    );

    const preference = await createMpPreference(
      PREFERENCE_INPUT,
      fetchMock as unknown as typeof fetch,
    );

    expect(preference).toEqual({ id: "pref-1", init_point: "https://mp.test/checkout/pref-1" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://mp.test/checkout/preferences");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer token-test");
    expect(JSON.parse(String(init.body)).external_reference).toBe("7");
  });

  it("usa sandbox_init_point cuando MP_SANDBOX está activo", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "token-test");
    vi.stubEnv("MP_SANDBOX", "1");
    const fetchMock = vi.fn(async () =>
      Response.json({
        id: "pref-1",
        init_point: "https://mp.test/checkout/pref-1",
        sandbox_init_point: "https://sandbox.mp.test/checkout/pref-1",
      }),
    );

    const preference = await createMpPreference(
      PREFERENCE_INPUT,
      fetchMock as unknown as typeof fetch,
    );
    expect(preference.init_point).toBe("https://sandbox.mp.test/checkout/pref-1");
  });

  it("ignora sandbox_init_point en producción aunque la API lo devuelva", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "token-test");
    vi.stubEnv("MP_SANDBOX", "");
    const fetchMock = vi.fn(async () =>
      Response.json({
        id: "pref-1",
        init_point: "https://mp.test/checkout/pref-1",
        sandbox_init_point: "https://sandbox.mp.test/checkout/pref-1",
      }),
    );

    const preference = await createMpPreference(
      PREFERENCE_INPUT,
      fetchMock as unknown as typeof fetch,
    );
    expect(preference.init_point).toBe("https://mp.test/checkout/pref-1");
  });

  it("falla si se pide sandbox y la respuesta no trae sandbox_init_point", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "token-test");
    vi.stubEnv("MP_SANDBOX", "true");
    const fetchMock = vi.fn(async () =>
      Response.json({ id: "pref-1", init_point: "https://mp.test/checkout/pref-1" }),
    );

    await expect(
      createMpPreference(PREFERENCE_INPUT, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow("preferencia incompleta");
  });

  it("exige MP_ACCESS_TOKEN para llamar a la API", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "");
    await expect(getMpPayment("1", vi.fn() as unknown as typeof fetch)).rejects.toThrow(
      "MP_ACCESS_TOKEN",
    );
  });

  it("devuelve null si el pago no existe y el primero al buscar por referencia", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "token-test");
    vi.stubEnv("MP_API_BASE", "https://mp.test");

    const notFound = vi.fn(async () => new Response("{}", { status: 404 }));
    await expect(getMpPayment("99", notFound as unknown as typeof fetch)).resolves.toBeNull();

    const search = vi.fn(async () => Response.json({ results: [{ id: 5, status: "approved" }] }));
    await expect(
      searchMpPaymentByReference("7", search as unknown as typeof fetch),
    ).resolves.toMatchObject({ id: 5, status: "approved" });
    const [url] = search.mock.calls[0] as unknown as [string];
    expect(url).toContain("external_reference=7");
  });
});
