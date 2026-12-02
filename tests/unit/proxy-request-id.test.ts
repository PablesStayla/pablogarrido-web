import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import adminProxy from "../../apps/admin/src/proxy";
import webProxy from "../../apps/web/src/proxy";

const UUID = /^[0-9a-f-]{36}$/;

describe("x-request-id en los proxies", () => {
  it("web: genera un id y lo devuelve en la respuesta", () => {
    const response = webProxy(new NextRequest("http://localhost/"));
    expect(response.headers.get("x-request-id")).toMatch(UUID);
  });

  it("web: conserva un id entrante válido y descarta uno peligroso", () => {
    const ok = webProxy(
      new NextRequest("http://localhost/", { headers: { "x-request-id": "trace-12345678" } }),
    );
    expect(ok.headers.get("x-request-id")).toBe("trace-12345678");

    const bad = webProxy(
      new NextRequest("http://localhost/", { headers: { "x-request-id": 'a b"c' } }),
    );
    expect(bad.headers.get("x-request-id")).toMatch(UUID);
  });

  it("admin: la página de login también lleva id", async () => {
    const response = await adminProxy(new NextRequest("http://localhost/admin/login"));
    expect(response.headers.get("x-request-id")).toMatch(UUID);
  });

  it("admin: el rebote a login sin sesión conserva el id", async () => {
    const response = await adminProxy(
      new NextRequest("http://localhost/admin", { headers: { "x-request-id": "trace-12345678" } }),
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("x-request-id")).toBe("trace-12345678");
  });
});
