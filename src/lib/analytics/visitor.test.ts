import { describe, expect, it } from "vitest";
import { dailyVisitorId } from "./visitor";

const secret = "secreto-de-prueba";
const ip = "203.0.113.10";
const ua = "Mozilla/5.0 (X11; Linux x86_64) Ejemplo/1.0";
// Mediodía UTC: la fecha de Chile coincide con la UTC en este instante.
const TUESDAY_NOON = Date.UTC(2026, 10, 7, 12);

describe("dailyVisitorId", () => {
  it("es determinista para el mismo día, IP y User-Agent", () => {
    expect(dailyVisitorId(secret, TUESDAY_NOON, ip, ua)).toBe(
      dailyVisitorId(secret, TUESDAY_NOON, ip, ua),
    );
  });
  it("rota al cambiar de día", () => {
    expect(dailyVisitorId(secret, TUESDAY_NOON, ip, ua)).not.toBe(
      dailyVisitorId(secret, TUESDAY_NOON + 86400000, ip, ua),
    );
  });
  it("cambia con la IP", () => {
    expect(dailyVisitorId(secret, TUESDAY_NOON, ip, ua)).not.toBe(
      dailyVisitorId(secret, TUESDAY_NOON, "198.51.100.7", ua),
    );
  });
  it("cambia con el User-Agent", () => {
    expect(dailyVisitorId(secret, TUESDAY_NOON, ip, ua)).not.toBe(
      dailyVisitorId(secret, TUESDAY_NOON, ip, `${ua} móvil`),
    );
  });
  it("rota también con el secreto", () => {
    expect(dailyVisitorId(secret, TUESDAY_NOON, ip, ua)).not.toBe(
      dailyVisitorId("otro-secreto", TUESDAY_NOON, ip, ua),
    );
  });
  it("devuelve hex de 64 caracteres y no contiene IP ni UA", () => {
    const id = dailyVisitorId(secret, TUESDAY_NOON, ip, ua);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(id).not.toContain(ip);
  });
});
