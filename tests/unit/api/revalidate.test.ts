import { afterEach, describe, expect, it, vi } from "vitest";

const revalidateTagMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
}));

import { signRevalidateBody } from "@/lib/revalidate-core";
import { POST } from "../../../apps/web/src/app/api/revalidate/route";

describe("POST /api/revalidate", () => {
  afterEach(() => {
    revalidateTagMock.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("responde 503 cuando CACHE_REVALIDATE_SECRET no está configurado", async () => {
    vi.stubEnv("CACHE_REVALIDATE_SECRET", "");
    const res = await POST(new Request("https://pegm.cl/api/revalidate", { method: "POST" }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "revalidate_disabled" });
  });

  it("responde 401 con firma HMAC inválida y 400 con payload inválido", async () => {
    const secret = "test-secret";
    vi.stubEnv("CACHE_REVALIDATE_SECRET", secret);

    const badSig = await POST(
      new Request("https://pegm.cl/api/revalidate", {
        method: "POST",
        headers: { "x-revalidate-signature": "deadbeef" },
        body: JSON.stringify({ tags: ["projects"] }),
      }),
    );
    expect(badSig.status).toBe(401);

    const badBody = JSON.stringify({ tags: ["unknown-tag"] });
    const badPayload = await POST(
      new Request("https://pegm.cl/api/revalidate", {
        method: "POST",
        headers: { "x-revalidate-signature": signRevalidateBody(secret, badBody) },
        body: badBody,
      }),
    );
    expect(badPayload.status).toBe(400);
  });

  it("revalida todas las etiquetas autorizadas y responde 200", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const secret = "test-secret";
    vi.stubEnv("CACHE_REVALIDATE_SECRET", secret);
    const body = JSON.stringify({ tags: ["projects", "courses"] });

    const res = await POST(
      new Request("https://pegm.cl/api/revalidate", {
        method: "POST",
        headers: { "x-revalidate-signature": signRevalidateBody(secret, body) },
        body,
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: true, tags: ["projects", "courses"] });
    expect(revalidateTagMock).toHaveBeenCalledWith("projects", "max");
    expect(revalidateTagMock).toHaveBeenCalledWith("courses", "max");
    logSpy.mockRestore();
  });
});
