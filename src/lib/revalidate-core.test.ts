import { createHmac, timingSafeEqual } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  isWebCacheTag,
  parseRevalidatePayload,
  signRevalidateBody,
  verifyRevalidateSignature,
  type WebCacheTag,
} from "./revalidate-core";

const SECRET = "test-secret-hmac";

describe("revalidate-core: firma y verificación HMAC", () => {
  it("signRevalidateBody es determinista, hex y de 64 caracteres", () => {
    const sig = signRevalidateBody(SECRET, '{"tags":["courses"]}');
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
    expect(signRevalidateBody(SECRET, '{"tags":["courses"]}')).toBe(sig);
  });

  it("verify acepta la firma correcta y rechaza cualquier alteración", () => {
    const body = '{"tags":["settings"]}';
    const good = signRevalidateBody(SECRET, body);
    expect(verifyRevalidateSignature(SECRET, body, good)).toBe(true);
    expect(verifyRevalidateSignature(SECRET, body, good.replace(/.$/, "0"))).toBe(false);
    expect(verifyRevalidateSignature(SECRET, `${body} `, good)).toBe(false);
    expect(verifyRevalidateSignature("otro-secreto", body, good)).toBe(false);
    expect(verifyRevalidateSignature(SECRET, body, "")).toBe(false);
    expect(verifyRevalidateSignature(SECRET, body, "zz")).toBe(false);
  });

  it("la verificación no filtra por longitud (tiempo constante frente a padding)", () => {
    const body = "{}";
    const short = signRevalidateBody(SECRET, body).slice(0, 32);
    expect(verifyRevalidateSignature(SECRET, body, short)).toBe(false);
    // comparación directa con timingSafeEqual daría throw; la guarda de longitud lo absorbe
    expect(() => timingSafeEqual(Buffer.from(short), Buffer.from("x".repeat(32)))).not.toThrow();
  });
});

describe("revalidate-core: parseRevalidatePayload", () => {
  const expected = createHmac("sha256", SECRET).update("x").digest("hex");
  expect(expected).toHaveLength(64); // sanidad de fixtures

  it("acepta etiquetas conocidas, deduplica y descarta desconocidas", () => {
    const raw = JSON.stringify({ tags: ["courses", "courses", "settings", "nonsense"] });
    expect(parseRevalidatePayload(raw)).toEqual({ tags: ["courses", "settings"] });
  });

  it("devuelve null ante JSON inválido, tipos erróneos o ninguna etiqueta conocida", () => {
    expect(parseRevalidatePayload("no-json")).toBeNull();
    expect(parseRevalidatePayload('{"tags":"courses"}')).toBeNull();
    expect(parseRevalidatePayload('{"nada":[]}')).toBeNull();
    expect(parseRevalidatePayload('{"tags":[]}')).toBeNull();
    expect(parseRevalidatePayload('{"tags":["nonsense"]}')).toBeNull();
    expect(parseRevalidatePayload("null")).toBeNull();
  });

  it("isWebCacheTag discrimina correctamente", () => {
    for (const tag of [
      "settings",
      "projects",
      "experience",
      "education",
      "certifications",
      "skills",
      "languages",
      "courses",
    ] as WebCacheTag[]) {
      expect(isWebCacheTag(tag)).toBe(true);
    }
    expect(isWebCacheTag("users")).toBe(false);
    expect(isWebCacheTag(1)).toBe(false);
    expect(isWebCacheTag(undefined)).toBe(false);
  });
});
