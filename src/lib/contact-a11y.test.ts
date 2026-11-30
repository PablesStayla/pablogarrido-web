import { describe, expect, it } from "vitest";
import { CONTACT_ERROR_ID, contactFieldA11y, contactFocusTarget } from "./contact-a11y";

describe("contactFieldA11y", () => {
  it("marca solo el campo inválido y lo enlaza al aviso", () => {
    expect(contactFieldA11y("email", "email")).toEqual({
      "aria-invalid": true,
      "aria-describedby": CONTACT_ERROR_ID,
    });
    expect(contactFieldA11y("email", "name")).toEqual({});
    expect(contactFieldA11y(undefined, "body")).toEqual({});
  });
});

describe("contactFocusTarget", () => {
  it("éxito lleva el foco al aviso de éxito", () => {
    expect(contactFocusTarget({ ok: true })).toBe("success");
  });

  it("error de campo lleva el foco a ese campo", () => {
    expect(contactFocusTarget({ error: "Correo inválido", field: "email" })).toBe("email");
  });

  it("error general lleva el foco al aviso de error", () => {
    expect(contactFocusTarget({ error: "Demasiados mensajes" })).toBe("error");
  });

  it("estado inicial no mueve el foco", () => {
    expect(contactFocusTarget({})).toBeNull();
  });
});
