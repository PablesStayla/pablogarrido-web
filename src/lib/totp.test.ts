import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  otpauthUri,
  totpCode,
  verifyTotp,
} from "./totp";

// Vectores oficiales RFC 6238 (SHA-1, semilla ASCII "12345678901234567890", 8 dígitos).
// Verificamos el código completo (HMAC + truncation dinámica) truncado a 6.
const RFC_SECRET_BASE32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const RFC_VECTORS: Array<[number, string]> = [
  [59_000, "287082"],
  [1_111_111_109_000, "081804"],
  [1_111_111_111_000, "050471"],
  [1_234_567_890_000, "005924"],
  [2_000_000_000_000, "279037"],
];

describe("base32", () => {
  it("codifica la semilla RFC al valor esperado", () => {
    expect(base32Encode(Buffer.from("12345678901234567890", "ascii"))).toBe(RFC_SECRET_BASE32);
  });

  it("decodifica de vuelta a la semilla original (ida y vuelta)", () => {
    expect(base32Decode(RFC_SECRET_BASE32).toString("ascii")).toBe("12345678901234567890");
  });

  it("tolera espacios, minúsculas y padding al decodificar", () => {
    expect(base32Decode("gezd gnbv gy3t qojq====").toString("ascii")).toBe("1234567890");
  });

  it("rechaza caracteres fuera del alfabeto", () => {
    expect(() => base32Decode("ABC!EFG")).toThrow("Base32");
  });
});

describe("totpCode (RFC 6238)", () => {
  for (const [atMs, expected] of RFC_VECTORS) {
    it(`genera ${expected} en t=${atMs} ms`, () => {
      expect(totpCode(RFC_SECRET_BASE32, atMs)).toBe(expected);
    });
  }
});

describe("verifyTotp", () => {
  it("acepta el código vigente y los de ±1 paso por desfase de reloj", () => {
    expect(verifyTotp(RFC_SECRET_BASE32, "287082", 1, 59_000)).toBe(true);
    expect(verifyTotp(RFC_SECRET_BASE32, "287082", 1, 59_000 + 30_000)).toBe(true); // +1 paso
    expect(verifyTotp(RFC_SECRET_BASE32, "287082", 1, 59_000 - 30_000)).toBe(true); // -1 paso
    expect(verifyTotp(RFC_SECRET_BASE32, "287082", 1, 59_000 + 60_000)).toBe(false); // fuera de ventana
  });

  it("rechaza códigos mal formados sin lanzar", () => {
    expect(verifyTotp(RFC_SECRET_BASE32, "abc", 1, 59_000)).toBe(false);
    expect(verifyTotp(RFC_SECRET_BASE32, "12345", 1, 59_000)).toBe(false);
    expect(verifyTotp(RFC_SECRET_BASE32, "1234567", 1, 59_000)).toBe(false);
    expect(verifyTotp(RFC_SECRET_BASE32, "", 1, 59_000)).toBe(false);
  });

  it("rechaza secretos inválidos de forma controlada", () => {
    expect(verifyTotp("no-es-base32!!", "123456", 1, 59_000)).toBe(false);
  });

  it("ignora espacios al comparar", () => {
    expect(verifyTotp(RFC_SECRET_BASE32, "287 082", 1, 59_000)).toBe(true);
  });
});

describe("generateTotpSecret / otpauthUri", () => {
  it("genera secretos Base32 de 32 caracteres (160 bits)", () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateTotpSecret()).not.toBe(secret);
  });

  it("construye una URI otpauth válida con los parámetros del perfil TOTP", () => {
    const uri = otpauthUri("ABC234", { issuer: "pablogarrido.cl", account: "admin" });
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain("secret=ABC234");
    expect(uri).toContain("issuer=pablogarrido.cl");
    expect(uri).toContain("digits=6");
    expect(uri).toContain("period=30");
  });
});

describe("verifyTotp: caracterización de bordes", () => {
  const secreto = RFC_SECRET_BASE32;
  const t = 59_000;
  const codigo = totpCode(secreto, t);

  it("ventana 0 acepta solo el paso exacto", () => {
    expect(verifyTotp(secreto, codigo, 0, t)).toBe(true);
    expect(verifyTotp(secreto, codigo, 0, t + 30_000)).toBe(false);
    expect(verifyTotp(secreto, codigo, 0, t - 30_000)).toBe(false);
  });

  it("ventana por defecto (1) acepta ±1 paso y rechaza ±2", () => {
    expect(verifyTotp(secreto, codigo, undefined, t + 30_000)).toBe(true);
    expect(verifyTotp(secreto, codigo, undefined, t - 30_000)).toBe(true);
    expect(verifyTotp(secreto, codigo, undefined, t + 60_000)).toBe(false);
    expect(verifyTotp(secreto, codigo, undefined, t - 60_000)).toBe(false);
  });

  it("cerca del epoch no evalúa pasos negativos y no lanza", () => {
    const enCero = totpCode(secreto, 0);
    expect(verifyTotp(secreto, enCero, 5, 0)).toBe(true);
    expect(verifyTotp(secreto, "000000", 5, 0)).toBe(enCero === "000000");
  });

  it("formato: 6 dígitos tras quitar espacios; rechaza 5, 7, letras y vacío", () => {
    expect(verifyTotp(secreto, ` ${codigo.slice(0, 3)}\t${codigo.slice(3)} `, 1, t)).toBe(true);
    for (const malo of ["", "12345", "1234567", "12a456", "１２３４５６"]) {
      expect(verifyTotp(secreto, malo, 1, t), malo).toBe(false);
    }
  });

  it("un secreto vacío no lanza", () => {
    expect(() => verifyTotp("", codigo, 1, t)).not.toThrow();
  });
});
