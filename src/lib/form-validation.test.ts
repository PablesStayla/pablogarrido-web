import { describe, expect, it } from "vitest";
import {
  CONTACT_FIELD_ORDER,
  firstInvalidField,
  LOGIN_FIELD_ORDER,
  validateContactField,
  validateContactForm,
  validateLoginField,
  validateLoginForm,
} from "./form-validation";

describe("validateContactField", () => {
  it("rechaza nombre vacío o solo espacios", () => {
    expect(validateContactField("name", "")).toBe("Ingresa tu nombre.");
    expect(validateContactField("name", "   ")).toBe("Ingresa tu nombre.");
    expect(validateContactField("name", "Pablo")).toBeUndefined();
  });

  it("rechaza nombre que excede 120 caracteres", () => {
    expect(validateContactField("name", "a".repeat(121))).toBe("El nombre es demasiado largo.");
  });

  it("distingue correo vacío de correo mal formado", () => {
    expect(validateContactField("email", "")).toBe("Ingresa tu correo.");
    expect(validateContactField("email", "no-valido")).toBe("Ingresa un correo válido.");
    expect(validateContactField("email", "  pablo@correo.cl  ")).toBeUndefined();
  });

  it("exige entre 10 y 5000 caracteres útiles en el mensaje", () => {
    expect(validateContactField("body", "   corto  ")).toBe(
      "El mensaje debe tener al menos 10 caracteres.",
    );
    expect(validateContactField("body", "x".repeat(5001))).toBe("El mensaje es demasiado largo.");
    expect(validateContactField("body", "Consulta sobre flotación en celdas.")).toBeUndefined();
  });
});

describe("validateContactForm", () => {
  it("devuelve errores por campo cuando el formulario está incompleto", () => {
    const result = validateContactForm({
      name: " ",
      email: "correo-invalido",
      body: "hola",
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({
      name: "Ingresa tu nombre.",
      email: "Ingresa un correo válido.",
      body: "El mensaje debe tener al menos 10 caracteres.",
    });
    expect(firstInvalidField(CONTACT_FIELD_ORDER, result.errors)).toBe("name");
  });

  it("aprueba un formulario de contacto válido", () => {
    const result = validateContactForm({
      name: "Camila Rojas",
      email: "camila@minera.cl",
      body: "Necesito cotizar una asesoría metalúrgica.",
    });

    expect(result).toEqual({ valid: true, errors: {} });
  });
});

describe("validateLoginField y validateLoginForm", () => {
  it("valida correo, contraseña y TOTP según mfaEnabled", () => {
    expect(validateLoginField("email", "")).toBe("Ingresa tu correo.");
    expect(validateLoginField("email", "admin@localhost")).toBe("Ingresa un correo válido.");
    expect(validateLoginField("password", "")).toBe("Ingresa tu contraseña.");
    expect(validateLoginField("totp", "", { mfaEnabled: false })).toBeUndefined();
    expect(validateLoginField("totp", "", { mfaEnabled: true })).toBe(
      "Ingresa el código de 6 dígitos.",
    );
    expect(validateLoginField("totp", "12ab", { mfaEnabled: true })).toBe(
      "El código debe tener exactamente 6 dígitos numéricos.",
    );
    expect(validateLoginField("totp", "123456", { mfaEnabled: true })).toBeUndefined();
  });

  it("rechaza formulario de login inválido y señala el primer campo con error", () => {
    const result = validateLoginForm(
      { email: "admin@pablo.cl", password: "", totp: "12" },
      { mfaEnabled: true },
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({
      password: "Ingresa tu contraseña.",
      totp: "El código debe tener exactamente 6 dígitos numéricos.",
    });
    expect(firstInvalidField(LOGIN_FIELD_ORDER, result.errors)).toBe("password");
  });

  it("aprueba credenciales completas sin MFA o con código válido", () => {
    expect(validateLoginForm({ email: "ADMIN@pablo.cl", password: "secreta" })).toEqual({
      valid: true,
      errors: {},
    });
    expect(
      validateLoginForm(
        { email: "admin@pablo.cl", password: "secreta", totp: "654321" },
        { mfaEnabled: true },
      ),
    ).toEqual({ valid: true, errors: {} });
  });
});
