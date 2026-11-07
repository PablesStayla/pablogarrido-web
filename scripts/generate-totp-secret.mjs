#!/usr/bin/env node
/**
 * Genera un secreto TOTP (Base32, 160 bits) para ADMIN_TOTP_SECRET.
 *
 * Uso:
 *   pnpm totp:generate
 *
 * 1. Ejecuta este script y guarda el secreto impreso.
 * 2. Vercel → proyecto pablogarrido-admin → Settings → Environment Variables:
 *    crea ADMIN_TOTP_SECRET (Production) con ese valor y vuelve a desplegar.
 * 3. En tu autenticador (Google Authenticator, Aegis, 1Password…) añade la
 *    cuenta con la URI otpauth:// impresa abajo (o pega el secreto manual).
 * 4. Verifica que el login del panel pida el código de 6 dígitos.
 *
 * El secreto no se guarda en ningún lado por este script: si no lo copias,
 * se pierde y solo hay que generar otro.
 */
import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 0x1f];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 0x1f];
  return output;
}

const secret = base32Encode(randomBytes(20));
const issuer = "pablogarrido.cl";
const account = "admin";
const uri =
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}` +
  `?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

console.log("\nSecreto TOTP (ADMIN_TOTP_SECRET):\n");
console.log(`  ${secret}\n`);
console.log("URI para tu autenticador:\n");
console.log(`  ${uri}\n`);
console.log("Pasos siguientes:");
console.log(
  "  1. Vercel → pablogarrido-admin → Environment Variables → ADMIN_TOTP_SECRET (Production)",
);
console.log("  2. Redeploy del admin y alta de la cuenta en tu autenticador");
console.log("  3. Login del panel: ahora pide el código de 6 dígitos\n");
