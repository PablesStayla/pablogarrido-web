import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * TOTP (RFC 6238) con SHA-1, 6 dígitos y paso de 30 s — el perfil que entienden
 * Google Authenticator, Aegis, 1Password, etc. Implementado sobre node:crypto,
 * sin dependencias nuevas.
 *
 * Uso: el administrador genera un secreto con `pnpm totp:generate`, lo configura
 * como ADMIN_TOTP_SECRET (Vercel → admin → Production) y lo da de alta en su
 * autenticador. Si la variable está definida, el login exige el código de 6
 * dígitos además de la contraseña. Si no está definida, el segundo factor se
 * omite (comportamiento previo).
 */

const STEP_SECONDS = 30;
const DIGITS = 6;
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Secreto Base32 de 20 bytes (160 bits), sin padding: formato de autenticadores. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 0x1f];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 0x1f];
  return output;
}

/** Decodifica Base32 tolerante: ignora espacios/guiones, minúsculas y padding. */
export function base32Decode(input: string): Buffer {
  const cleaned = input.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
  if (cleaned.length === 0) throw new Error("Secreto TOTP vacío");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) throw new Error("Secreto TOTP inválido (caracteres Base32)");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** HOTP (RFC 4226) truncado a 6 dígitos para un contador dado. */
function hotp(secret: Buffer, counter: bigint): string {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", secret).update(counterBuf).digest();
  const byteAt = (index: number) => digest[index] ?? 0;
  const offset = byteAt(digest.length - 1) & 0x0f;
  const binary =
    ((byteAt(offset) & 0x7f) << 24) |
    ((byteAt(offset + 1) & 0xff) << 16) |
    ((byteAt(offset + 2) & 0xff) << 8) |
    byteAt(offset + 3);
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
}

/** Código TOTP para el instante dado (por defecto, ahora). */
export function totpCode(secretBase32: string, atMs: number = Date.now()): string {
  const secret = base32Decode(secretBase32);
  const counter = BigInt(Math.floor(atMs / 1000 / STEP_SECONDS));
  return hotp(secret, counter);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Verifica un código TOTP de 6 dígitos con ventana de tolerancia (±`window`
 * pasos; 1 por defecto = ±30 s) por desfase de reloj. Devuelve true si coincide
 * en cualquier paso de la ventana. Entradas malformadas devuelven false.
 */
/** Código sin espacios si son exactamente 6 dígitos; si no, null. */
function codigoNormalizado(code: string): string | null {
  const normalized = code.replace(/\s/g, "");
  return /^\d{6}$/.test(normalized) ? normalized : null;
}

function decodificarSecreto(secretBase32: string): Buffer | null {
  try {
    return base32Decode(secretBase32);
  } catch {
    return null;
  }
}

/** Compara contra cada paso de la ventana ±window alrededor de `counter`. */
function coincideEnVentana(secret: Buffer, code: string, counter: bigint, window: number): boolean {
  for (let offset = -window; offset <= window; offset++) {
    const step = counter + BigInt(offset);
    if (step < BigInt(0)) continue; // antes del epoch: no existe ventana TOTP
    if (safeEqual(hotp(secret, step), code)) return true;
  }
  return false;
}

export function verifyTotp(
  secretBase32: string,
  code: string,
  window = 1,
  atMs: number = Date.now(),
): boolean {
  const normalized = codigoNormalizado(code);
  if (!normalized) return false;
  const secret = decodificarSecreto(secretBase32);
  if (!secret) return false;
  const counter = BigInt(Math.floor(atMs / 1000 / STEP_SECONDS));
  return coincideEnVentana(secret, normalized, counter, window);
}

/** URI otpauth:// para dar de alta la cuenta en el autenticador. */
export function otpauthUri(
  secretBase32: string,
  { issuer = "pablogarrido.cl", account = "admin" }: { issuer?: string; account?: string } = {},
): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
