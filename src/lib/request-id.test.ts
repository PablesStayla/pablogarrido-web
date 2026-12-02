import { describe, expect, it } from "vitest";
import { REQUEST_ID_HEADER, requestIdFromHeaders, resolveRequestId } from "@/lib/request-id";

describe("resolveRequestId", () => {
  it("reutiliza un id entrante válido", () => {
    expect(resolveRequestId("abc12345-def", () => "nuevo")).toBe("abc12345-def");
  });

  it("genera uno nuevo si falta", () => {
    expect(resolveRequestId(null, () => "generado")).toBe("generado");
    expect(resolveRequestId(undefined, () => "generado")).toBe("generado");
    expect(resolveRequestId("", () => "generado")).toBe("generado");
  });

  it("descarta ids demasiado cortos, largos o con caracteres peligrosos", () => {
    expect(resolveRequestId("corto", () => "generado")).toBe("generado");
    expect(resolveRequestId("a".repeat(65), () => "generado")).toBe("generado");
    expect(resolveRequestId("abc12345\nlevel:error", () => "generado")).toBe("generado");
    expect(resolveRequestId("abc 12345", () => "generado")).toBe("generado");
  });

  it("por defecto genera un UUID", () => {
    expect(resolveRequestId(null)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("requestIdFromHeaders", () => {
  it("lee el id como string o como lista", () => {
    expect(requestIdFromHeaders({ [REQUEST_ID_HEADER]: "abc12345-def" })).toBe("abc12345-def");
    expect(requestIdFromHeaders({ [REQUEST_ID_HEADER]: ["abc12345-def", "otro"] })).toBe(
      "abc12345-def",
    );
  });

  it("devuelve undefined si falta o no es válido", () => {
    expect(requestIdFromHeaders(undefined)).toBeUndefined();
    expect(requestIdFromHeaders({})).toBeUndefined();
    expect(requestIdFromHeaders({ [REQUEST_ID_HEADER]: "x y" })).toBeUndefined();
  });
});
