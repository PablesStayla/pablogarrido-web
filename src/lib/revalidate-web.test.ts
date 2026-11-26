import { afterEach, describe, expect, it, vi } from "vitest";

const updateTagMock = vi.fn();

vi.mock("next/cache", () => ({
  updateTag: (tag: string) => updateTagMock(tag),
}));

import { verifyRevalidateSignature } from "./revalidate-core";
import { updateTagsWithWebhook } from "./revalidate-web";

describe("updateTagsWithWebhook", () => {
  afterEach(() => {
    updateTagMock.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("actualiza etiquetas locales sin duplicados y omite webhook sin configuración", async () => {
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "");
    vi.stubEnv("WEB_ORIGIN", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await updateTagsWithWebhook("projects", "projects", "courses");

    expect(updateTagMock).toHaveBeenCalledTimes(2);
    expect(updateTagMock).toHaveBeenCalledWith("projects");
    expect(updateTagMock).toHaveBeenCalledWith("courses");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envía el webhook firmado con HMAC al origen normalizado", async () => {
    const secret = "reval-secret-test";
    vi.stubEnv("CACHE_REVALIDATE_SECRET", secret);
    vi.stubEnv("WEB_ORIGIN", "https://pegm.cl///");
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await updateTagsWithWebhook("projects", "settings");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://pegm.cl/api/revalidate");
    expect(init.method).toBe("POST");
    const body = String(init.body);
    const headers = init.headers as Record<string, string>;
    expect(verifyRevalidateSignature(secret, body, headers["x-revalidate-signature"])).toBe(true);
    expect(JSON.parse(body)).toEqual({ tags: ["projects", "settings"] });
  });

  it("nunca lanza ante respuestas no-2xx ni errores de red", async () => {
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "s");
    vi.stubEnv("WEB_ORIGIN", "https://pegm.cl");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 502 })),
    );
    await expect(updateTagsWithWebhook("courses")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      }),
    );
    await expect(updateTagsWithWebhook("courses")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe("updateTagsWithWebhook: caracterización de bordes", () => {
  afterEach(() => {
    updateTagMock.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sin etiquetas no llama al webhook aunque esté configurado", async () => {
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "s");
    vi.stubEnv("WEB_ORIGIN", "https://pegm.cl");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await updateTagsWithWebhook();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(updateTagMock).not.toHaveBeenCalled();
  });

  it("con solo uno de los dos valores de configuración no llama al webhook", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "s");
    vi.stubEnv("WEB_ORIGIN", "");
    await updateTagsWithWebhook("projects");
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "");
    vi.stubEnv("WEB_ORIGIN", "https://pegm.cl");
    await updateTagsWithWebhook("projects");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un error que no es Error se registra como texto y no lanza", async () => {
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "s");
    vi.stubEnv("WEB_ORIGIN", "https://pegm.cl");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw "caído";
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(updateTagsWithWebhook("projects")).resolves.toBeUndefined();
    const registro = JSON.parse(String(warn.mock.calls[0][0]));
    expect(registro).toMatchObject({ err: "caído", tags: ["projects"] });
  });
});
