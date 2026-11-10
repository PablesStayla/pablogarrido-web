import { describe, expect, it } from "vitest";
import { clientIp, contactRateLimitPerHour, rateLimitKey } from "./rate-limit";

describe("contactRateLimitPerHour", () => {
  it("usa 5 por defecto si falta, no es entero válido o es menor que 1", () => {
    for (const bad of [undefined, "", "   ", "abc", "2.5", "0", "-3", "10abc", "1e2"]) {
      expect(contactRateLimitPerHour(bad)).toBe(5);
    }
  });

  it("acepta enteros positivos válidos y recorta espacios", () => {
    expect(contactRateLimitPerHour("1")).toBe(1);
    expect(contactRateLimitPerHour("12")).toBe(12);
    expect(contactRateLimitPerHour("  20  ")).toBe(20);
  });
});

describe("rate limit: helpers puros", () => {
  it("clientIp toma la primera IP de x-forwarded-for", () => {
    const headers = new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
    expect(clientIp(headers)).toBe("1.2.3.4");
  });

  it("clientIp usa x-real-ip como respaldo", () => {
    const headers = new Headers({ "x-real-ip": "9.9.9.9" });
    expect(clientIp(headers)).toBe("9.9.9.9");
  });

  it("clientIp devuelve 'desconocida' sin cabeceras", () => {
    expect(clientIp(new Headers())).toBe("desconocida");
  });

  it("rateLimitKey es determinista, hexadecimal y separa ámbitos", () => {
    const a = rateLimitKey("login", "1.2.3.4:a@b.cl");
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(rateLimitKey("login", "1.2.3.4:a@b.cl")).toBe(a);
    expect(rateLimitKey("contact", "1.2.3.4:a@b.cl")).not.toBe(a);
  });
});
