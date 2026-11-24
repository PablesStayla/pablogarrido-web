import { afterEach, describe, expect, it, vi } from "vitest";

const verifySessionTokenMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  SESSION_COOKIE: "__Host-pegm_session",
  verifySessionToken: (token: string) => verifySessionTokenMock(token),
}));

import { NextRequest } from "next/server";
import adminProxy from "../../apps/admin/src/proxy";
import webProxy from "../../apps/web/src/proxy";

describe("proxies web y admin", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("web proxy inyecta Content-Security-Policy con nonce solo en producción", () => {
    vi.stubEnv("NODE_ENV", "development");
    const devRes = webProxy(new NextRequest("https://pegm.cl/proyectos"));
    expect(devRes.headers.get("content-security-policy")).toBeNull();

    vi.stubEnv("NODE_ENV", "production");
    const prodRes = webProxy(new NextRequest("https://pegm.cl/proyectos"));
    const csp = prodRes.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src");
    expect(csp).toContain("'nonce-");
  });

  it("admin proxy redirige a /admin/login?from=... sin sesión y permite /admin/login", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const loginRes = await adminProxy(new NextRequest("https://admin.pegm.cl/admin/login"));
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("content-security-policy")).toContain("'nonce-");

    const unauth = await adminProxy(new NextRequest("https://admin.pegm.cl/admin/analitica"));
    expect(unauth.status).toBe(307);
    expect(unauth.headers.get("location")).toBe(
      "https://admin.pegm.cl/admin/login?from=%2Fadmin%2Fanalitica",
    );

    verifySessionTokenMock.mockResolvedValue({ email: "admin@pegm.cl", name: "Pablo", epoch: 1 });
    const authedReq = new NextRequest("https://admin.pegm.cl/admin/analitica", {
      headers: { cookie: "__Host-pegm_session=valid-jwt" },
    });
    const authedRes = await adminProxy(authedReq);
    expect(authedRes.status).toBe(200);
    expect(authedRes.headers.get("content-security-policy")).toContain("'nonce-");
  });
});
