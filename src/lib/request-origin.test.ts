import { describe, expect, it } from "vitest";
import { isSameOrigin } from "./request-origin";

const bind = { origin: "http://0.0.0.0:3000", protocol: "http:" };

function request(headers: Record<string, string>, nextUrl = bind) {
  return { headers: new Headers(headers), nextUrl };
}

describe("isSameOrigin", () => {
  it("acepta localhost cuando el servidor está ligado a 0.0.0.0", () => {
    expect(isSameOrigin(request({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(
      true,
    );
  });

  it("acepta 127.0.0.1 con el mismo puerto", () => {
    expect(isSameOrigin(request({ origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" }))).toBe(
      true,
    );
  });

  it("rechaza otro origen", () => {
    expect(isSameOrigin(request({ origin: "https://evil.example", host: "localhost:3000" }))).toBe(
      false,
    );
  });

  it("rechaza peticiones sin Origin o con Origin inválido", () => {
    expect(isSameOrigin(request({ host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(request({ origin: "null", host: "localhost:3000" }))).toBe(false);
  });

  it("detrás de un proxy usa X-Forwarded-Host y X-Forwarded-Proto", () => {
    expect(
      isSameOrigin(
        request({
          origin: "https://pablogarrido.cl",
          "x-forwarded-host": "pablogarrido.cl",
          "x-forwarded-proto": "https",
        }),
      ),
    ).toBe(true);
    expect(
      isSameOrigin(
        request({
          origin: "http://pablogarrido.cl",
          "x-forwarded-host": "pablogarrido.cl",
          "x-forwarded-proto": "https",
        }),
      ),
    ).toBe(false);
  });

  it("sin cabecera Host cae al origen calculado por Next", () => {
    expect(isSameOrigin(request({ origin: "http://0.0.0.0:3000" }))).toBe(true);
    expect(isSameOrigin(request({ origin: "http://localhost:3000" }))).toBe(false);
  });

  it("admite listas en las cabeceras forwarded y usa el primer valor", () => {
    expect(
      isSameOrigin(
        request({
          origin: "https://pablogarrido.cl",
          host: "interno:3000",
          "x-forwarded-host": "pablogarrido.cl, interno:3000",
          "x-forwarded-proto": "https, http",
        }),
      ),
    ).toBe(true);
  });
});
