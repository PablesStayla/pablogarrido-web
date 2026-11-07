import { describe, expect, it } from "vitest";
import { buildCsp, generateNonce } from "./csp";

describe("generateNonce", () => {
  it("genera nonces únicos de 24 caracteres base64 (16 bytes)", () => {
    const a = generateNonce();
    const b = generateNonce();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
});

describe("buildCsp", () => {
  it("incluye el nonce en script-src y nunca 'unsafe-inline'", () => {
    const csp = buildCsp("abc123");
    expect(csp).toContain("script-src 'self' 'nonce-abc123'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it("mantiene las directivas duras (object-src, base-uri, frame-ancestors)", () => {
    const csp = buildCsp("n");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("form-action 'self'");
  });

  it("dos peticiones con distinto nonce producen políticas distintas", () => {
    expect(buildCsp("one")).not.toBe(buildCsp("two"));
  });
});
