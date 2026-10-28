import { describe, expect, it } from "vitest";
import { resolveInitialAdminCredentials, SeedCredentialsError } from "./seed-credentials";

describe("resolveInitialAdminCredentials", () => {
  it("normaliza el correo inicial igual que el formulario de login", () => {
    expect(
      resolveInitialAdminCredentials({ ADMIN_EMAIL: " Pablo@Ejemplo.cl ", ADMIN_PASSWORD: "test" })
        .email,
    ).toBe("pablo@ejemplo.cl");
  });
  it("usa credenciales por defecto fuera de producción", () => {
    expect(resolveInitialAdminCredentials({ NODE_ENV: "development" })).toEqual({
      email: "admin@pablo.cl",
      password: "admin1234",
    });
  });

  it("sin NODE_ENV se comporta como desarrollo", () => {
    expect(resolveInitialAdminCredentials({})).toEqual({
      email: "admin@pablo.cl",
      password: "admin1234",
    });
  });

  it("respeta las variables definidas fuera de producción", () => {
    expect(
      resolveInitialAdminCredentials({
        NODE_ENV: "test",
        ADMIN_EMAIL: "otro@pablo.cl",
        ADMIN_PASSWORD: "secreta-123456",
      }),
    ).toEqual({ email: "otro@pablo.cl", password: "secreta-123456" });
  });

  it("exige ADMIN_EMAIL y ADMIN_PASSWORD en producción", () => {
    expect(() => resolveInitialAdminCredentials({ NODE_ENV: "production" })).toThrow(
      SeedCredentialsError,
    );
  });

  it("también falla si solo falta una de las variables", () => {
    expect(() =>
      resolveInitialAdminCredentials({
        NODE_ENV: "production",
        ADMIN_EMAIL: "pablo@dominio.cl",
      }),
    ).toThrow(SeedCredentialsError);
  });

  it("trata una contraseña de solo espacios como ausente en producción", () => {
    expect(() =>
      resolveInitialAdminCredentials({
        NODE_ENV: "production",
        ADMIN_EMAIL: "pablo@dominio.cl",
        ADMIN_PASSWORD: "   ",
      }),
    ).toThrow(SeedCredentialsError);
  });

  it("rechaza la contraseña por defecto en producción", () => {
    expect(() =>
      resolveInitialAdminCredentials({
        NODE_ENV: "production",
        ADMIN_EMAIL: "pablo@dominio.cl",
        ADMIN_PASSWORD: "admin1234",
      }),
    ).toThrow(/por defecto/);
  });

  it("acepta credenciales explícitas en producción", () => {
    expect(
      resolveInitialAdminCredentials({
        NODE_ENV: "production",
        ADMIN_EMAIL: "pablo@dominio.cl",
        ADMIN_PASSWORD: "una-clave-larga-y-unica",
      }),
    ).toEqual({ email: "pablo@dominio.cl", password: "una-clave-larga-y-unica" });
  });
});
